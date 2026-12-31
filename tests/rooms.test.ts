import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BlobsServer } from "@netlify/blobs/server";
import { addAnswer, addPlayer, applyHostOp, HostOp, newRoom, toParticipantView } from "@/lib/room-logic";
import { blobStore, createRoom, firebaseStore, getRoom, memoryStore, NoSharedStore, RoomStore, updateRoom } from "@/lib/server/room-repo";
import { generateSession } from "@/lib/session-engine";
import { readRound } from "@/lib/insight";
import { buildReport } from "@/lib/report";
import { RoomState } from "@/types";

let id = 0;
const op = (r: RoomState, o: HostOp, now = 1000) => applyHostOp(r, o, `op${id++}`, now);
const quiz = () => {
  let r = newRoom({ code: "123456", now: 0, slug: "quick-quiz" });
  for (const n of ["a", "b", "c"]) r = addPlayer(r, { id: n, nickname: "نور", avatar: "⚡" }, 0).room;
  return op(op(r, { type: "start" }), { type: "launch", index: 0 }, 1000);
};

test("same nickname becomes a second person, a retried join does not", () => {
  const r = quiz();
  assert.deepEqual(r.players.map((p) => p.nickname), ["نور", "نور 2", "نور 3"]);
  assert.equal(addPlayer(r, { id: "a", nickname: "x", avatar: "" }, 1).room, r);
});
test("answers: scored once, first stands, stale, late, foreign and malformed are rejected", () => {
  let r = quiz();
  const right = r.currentRound!.correctAnswer as number;
  const send = (playerId: string, answer: unknown, seq = r.roundSeq, now = 2000) => addAnswer(r, { playerId, roundSeq: seq, answer }, now);
  for (const bad of [send("zz", right), send("a", 99), send("a", -1), send("a", right, r.roundSeq - 1), send("a", right, r.roundSeq, 1e9)]) assert.equal(bad.accepted, false);
  r = send("a", right).room;
  assert.equal(send("a", (right + 1) % 4).room, r);
  r = send("b", (right + 1) % 4).room;
  assert.ok(r.players.every((p) => p.score === 0), "score is not leaked before the reveal");
  r = op(op(r, { type: "results" }), { type: "results" });
  assert.ok(r.players[0].score >= 100 && r.players[0].score <= 150);
  assert.equal(r.players[1].score, 0);
  assert.equal(r.stats.length, 1);
  assert.deepEqual([r.stats[0].answered, r.stats[0].expected, r.stats[0].correct], [2, 3, 1]);
});
test("phones never see the answer key early, nor other players' ids", () => {
  const r = quiz();
  const v = toParticipantView(r, "a");
  assert.equal(v.round!.correctAnswer, undefined);
  assert.equal(v.round!.explanationAr, undefined);
  assert.ok(!JSON.stringify(v).includes('"b"'));
  assert.notEqual(toParticipantView(op(r, { type: "results" }), "a").round!.correctAnswer, undefined);
});
test("a retried command is applied once", () => {
  const r = op(quiz(), { type: "results" });
  const once = applyHostOp(r, { type: "next" }, "same", 5);
  assert.equal(applyHostOp(once, { type: "next" }, "same", 6), once);
});
test("a full session with a rescue detour ends in an honest report", () => {
  const session = generateSession({ participants: 5, minutes: 20, goal: "cooperation", audience: "adults", energy: "medium", phones: false });
  let r = op(newRoom({ code: "local-1", now: 0, session, mode: "local" }), { type: "start" }, 0);
  assert.equal(r.status, "FACILITATING");
  r = op(r, { type: "detour", slug: "charades" }, 60000);
  assert.ok(r.isDetour);
  r = op(r, { type: "goStage", index: 1 }, 120000);
  assert.equal(r.activitySlug, session.stages[1].activity.slug);
  r = op(r, { type: "end" }, 600000);
  const rep = buildReport(r, 600000);
  assert.equal(rep.actualDurationMinutes, 10);
  assert.equal(rep.participantCount, null);
  assert.equal(rep.participationPercent, null);
  assert.equal(rep.completedStagesCount, 2);
  assert.equal(rep.totalStagesCount, 3);
  assert.equal(rep.activities.length, 4);
});
test("insights read the room", () => {
  const round = { id: "x", roundNumber: 1, promptAr: "?", optionsAr: ["أ", "ب"] };
  const votes = (...v: (number | string)[]) => ({ currentRound: round, players: [], answers: v.map((answer, i) => ({ playerId: `${i}`, roundSeq: 1, answer, answeredAt: 0, points: 0 })) });
  assert.equal(readRound(votes())!.kind, "silent");
  assert.equal(readRound(votes(0, 0, 1, 1))!.kind, "split");
  assert.equal(readRound(votes(0, 0, 0, 0))!.kind, "consensus");
  assert.equal(readRound(votes(0, 0, 0, 0, 1))!.kind, "minority");
  assert.equal(readRound(votes("أمل", "أمل", "هدوء"))!.kind, "words");
});

// ---- the same concurrency contract, against every storage backend ----
const blobs = new BlobsServer({ directory: mkdtempSync(join(tmpdir(), "spark-blobs-")), token: "t", port: 0 });
let port = 0;
before(async () => { port = (await blobs.start()).port; });
after(() => blobs.stop());

// The local emulator checks the ETag and then writes in separate steps, so it is not atomic the way
// the hosted service is. Sending it one PUT at a time restores the guarantee production gives.
let puts: Promise<unknown> = Promise.resolve();
const atomicPuts: typeof fetch = (url, init) => {
  if (init?.method?.toUpperCase() !== "PUT") return fetch(url, init);
  const run = puts.then(() => fetch(url, init));
  puts = run.catch(() => {});
  return run;
};

function fakeFirebase(): typeof fetch {
  const db = new Map<string, string>();
  const tag = (v?: string) => (v ? `"${v.length}-${v.slice(-40)}-${v.match(/version\\":(\d+)/)?.[1]}"` : "null_etag");
  return (async (url: string, init: any = {}) => {
    const cur = db.get(url);
    await new Promise((r) => setTimeout(r, 1));
    if (init.method === "PUT") {
      if (init.headers["if-match"] !== tag(db.get(url))) return new Response("null", { status: 412 });
      db.set(url, init.body);
      return new Response(init.body);
    }
    return new Response(cur ?? "null", { headers: { ETag: tag(cur) } });
  }) as any;
}
const stores: Record<string, () => RoomStore> = {
  memory: () => memoryStore(),
  "netlify blobs": () => blobStore({ name: "rooms", siteID: "s", token: "t", edgeURL: `http://localhost:${port}`, uncachedEdgeURL: `http://localhost:${port}`, consistency: "strong", fetch: atomicPuts } as any),
  "firebase rest": () => firebaseStore("https://x.firebaseio.com", "k", fakeFirebase()),
};
for (const [name, make] of Object.entries(stores)) test(`${name}: 20 simultaneous joins and answers, none lost`, async () => {
  const s = make();
  const room = await createRoom((code) => newRoom({ code, now: Date.now(), slug: "this-or-that" }), "key", s);
  const ids = Array.from({ length: 20 }, (_, i) => `player-${i}`);
  await Promise.all(ids.map((p) => updateRoom(room.code, (x) => ({ room: addPlayer(x.room, { id: p, nickname: p, avatar: "" }, Date.now()).room, result: 0 }), s)));
  await updateRoom(room.code, (x) => ({ room: applyHostOp(op(x.room, { type: "start" }, Date.now()), { type: "launch", index: 0 }, "l", Date.now()), result: 0 }), s);
  await Promise.all(ids.map((p, i) => updateRoom(room.code, (x) => ({ room: addAnswer(x.room, { playerId: p, roundSeq: 1, answer: i % 2 }, Date.now()).room, result: 0 }), s)));
  const got = (await getRoom(room.code, s))!.room;
  assert.equal(got.players.length, 20);
  assert.equal(got.answers.length, 20);
  assert.equal(await getRoom("000001", s), null);
});

test("a host without shared storage refuses to open a room instead of losing it later", async () => {
  const keep = { ...process.env };
  for (const k of ["FIREBASE_DATABASE_URL", "NEXT_PUBLIC_FIREBASE_DATABASE_URL", "NETLIFY", "NETLIFY_BLOBS_CONTEXT"]) delete process.env[k];
  process.env.VERCEL = "1";
  try {
    await assert.rejects(createRoom((code) => newRoom({ code, now: Date.now(), slug: "quick-quiz" }), "k"), NoSharedStore);
  } finally {
    process.env = keep;
  }
});
