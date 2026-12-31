"use client";
// Browser side of a room: polling that follows the pace of the session, commands that survive
// a weak connection, and purely local rooms for the demo and for sessions without phones.

import { useCallback, useEffect, useRef, useState } from "react";
import { ParticipantView, Player, RoomState, SparkSession } from "@/types";
import { addAnswer, addPlayer, applyHostOp, HostOp, newRoom, toParticipantView } from "./room-logic";
import { roomActivity, usesPhones } from "./room-logic";

// ---------- clock ----------
// Phones are often minutes off. Every deadline is measured against the server's clock.
let offset = 0;
let bestRtt = Infinity;
export const serverNow = () => Date.now() + offset;

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const t0 = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const res = await fetch(url, { cache: "no-store", ...init, signal: ctrl.signal });
    const data = await res.json();
    const rtt = Date.now() - t0;
    if (typeof data.now === "number" && rtt < bestRtt * 1.5) {
      bestRtt = Math.min(rtt, bestRtt);
      offset = data.now - (t0 + rtt / 2);
    }
    if (!res.ok) throw new HttpError(res.status, data.error ?? "حدث خطأ غير متوقع.");
    return data as T;
  } finally {
    clearTimeout(timer);
  }
}
const post = (body: object, headers: Record<string, string> = {}): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json", ...headers },
  body: JSON.stringify(body),
});

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;

const store = {
  get<T>(k: string): T | null {
    try {
      return JSON.parse(localStorage.getItem(k) ?? "null");
    } catch {
      return null;
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  },
};

// ---------- local rooms ----------
const localRooms = new Map<string, RoomState>();
const localListeners = new Map<string, Set<() => void>>();
export const isLocalCode = (code: string) => /^(local|demo)-/.test(code);

function readLocal(code: string): RoomState | null {
  if (!localRooms.has(code)) {
    const saved = store.get<RoomState>(`spark_local_${code}`);
    if (saved) localRooms.set(code, saved);
  }
  return localRooms.get(code) ?? null;
}
export function writeLocal(room: RoomState) {
  localRooms.set(room.code, room);
  if (room.mode === "local") store.set(`spark_local_${room.code}`, room);
  localListeners.get(room.code)?.forEach((fn) => fn());
}
function watchLocal(code: string, fn: () => void) {
  if (!localListeners.has(code)) localListeners.set(code, new Set());
  localListeners.get(code)!.add(fn);
  return () => void localListeners.get(code)?.delete(fn);
}
export const peekLocal = readLocal;

// ---------- create & join ----------
export async function createRoom(input: { slug?: string; session?: SparkSession }): Promise<string> {
  const draft = newRoom({ code: `local-${uid().slice(0, 8)}`, now: Date.now(), mode: "local", ...input });
  const needsPhones = input.session ? input.session.stages.some((s) => usesPhones(s.activity)) : usesPhones(roomActivity(draft));
  if (!needsPhones) {
    // Nothing to join: runs on this device alone, even with no internet.
    writeLocal(draft);
    return draft.code;
  }
  const { room, hostKey } = await call<{ room: RoomState; hostKey: string }>("/api/rooms", post(input));
  store.set(`spark_host_${room.code}`, hostKey);
  return room.code;
}

export async function joinRoom(code: string, nickname: string, avatar: string): Promise<Player> {
  const key = `spark_player_${code}`;
  const id = store.get<string>(`${key}_pending`) ?? uid();
  store.set(`${key}_pending`, id);
  let last: unknown;
  for (let i = 0; i < 3; i++) {
    try {
      const { player } = await call<{ player: Player }>(`/api/rooms/${code}/players`, post({ id, nickname, avatar }));
      store.set(key, player.id);
      return player;
    } catch (e) {
      if (e instanceof HttpError && (e.status < 500 || e.status === 501)) throw e;
      last = e;
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
  throw last instanceof HttpError ? last : new Error("الاتصال ضعيف. تأكد من الإنترنت وحاول مرة أخرى.");
}
export const savedPlayerId = (code: string) => store.get<string>(`spark_player_${code}`);
export function forgetPlayer(code: string) {
  try {
    localStorage.removeItem(`spark_player_${code}`);
    localStorage.removeItem(`spark_player_${code}_pending`);
  } catch {}
}

/** setTimeout loop that pauses while the tab is hidden and wakes immediately when it returns. */
function usePoll(run: () => Promise<number | null>, enabled: boolean) {
  const ref = useRef(run);
  ref.current = run;
  const kick = useRef<() => void>(() => {});
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    let busy = false;
    const tick = async () => {
      if (!alive || busy) return;
      busy = true;
      const wait = await ref.current();
      busy = false;
      clearTimeout(timer);
      if (alive && wait !== null && !document.hidden) timer = setTimeout(tick, wait);
    };
    kick.current = tick;
    const wake = () => !document.hidden && tick();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    tick();
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [enabled]);
  return kick;
}

const PACE: Record<RoomState["status"], number> = {
  LOBBY: 2000, COUNTDOWN: 900, PLAYING_ROUND: 1200, ROUND_RESULTS: 1500, FACILITATING: 5000, ACTIVITY_DONE: 2500, SESSION_DONE: 15000,
};

// ---------- host ----------
export function useHostRoom(code: string) {
  const local = isLocalCode(code);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [online, setOnline] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const current = useRef<RoomState | null>(null);
  const queue = useRef<{ op: HostOp; opId: string }[]>([]);
  const flushing = useRef(false);

  const show = useCallback((r: RoomState) => {
    current.current = r;
    setRoom(r);
  }, []);

  useEffect(() => {
    if (!local) return;
    const sync = () => {
      const r = readLocal(code);
      r ? show(r) : setError("انتهت هذه الجلسة المحلية. ابدأ جلسة جديدة.");
    };
    sync();
    return watchLocal(code, sync);
  }, [code, local, show]);

  const headers = useCallback(() => ({ "x-spark-host": store.get<string>(`spark_host_${code}`) ?? "" }), [code]);

  const kick = usePoll(async () => {
    if (queue.current.length || flushing.current) return 600;
    const known = current.current;
    try {
      const data = await call<{ unchanged?: boolean; room?: RoomState; view?: ParticipantView }>(
        `/api/rooms/${code}${known ? `?v=${known.version}` : ""}`, { headers: headers() }
      );
      setOnline(true);
      if (data.view) {
        setError("هذه الغرفة يديرها جهاز آخر. افتحها من الجهاز الذي أنشأها.");
        return null;
      }
      // A command issued while this request was in flight is newer than its reply.
      if (data.room && !queue.current.length && !flushing.current && data.room.version >= (current.current?.version ?? 0)) show(data.room);
    } catch (e) {
      if (e instanceof HttpError && e.status === 404) {
        setError(e.message);
        return null;
      }
      setOnline(false);
      return 3000;
    }
    const s = current.current?.status ?? "LOBBY";
    // The host itself drives results and endings, so it can relax there.
    return s === "PLAYING_ROUND" ? 1000 : Math.max(1500, PACE[s]);
  }, !local);

  const flush = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    while (queue.current.length) {
      try {
        const { room: fresh } = await call<{ room: RoomState }>(`/api/rooms/${code}`, post(queue.current[0], headers()));
        queue.current.shift();
        setOnline(true);
        if (!queue.current.length) show(fresh);
      } catch (e) {
        if (e instanceof HttpError && e.status < 500) {
          queue.current = [];
          setError(e.message);
          break;
        }
        setOnline(false);
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
    flushing.current = false;
    kick.current();
  }, [code, headers, kick, show]);

  const dispatch = useCallback((op: HostOp) => {
    const before = current.current;
    if (!before) return;
    const opId = uid();
    const next = applyHostOp(before, op, opId, serverNow());
    if (local) return writeLocal(next);
    show(next);
    queue.current.push({ op, opId });
    void flush();
  }, [flush, local, show]);

  return { room, dispatch, online, error };
}

// ---------- participant ----------
export function usePlayerRoom(code: string, playerId: string | null) {
  const local = isLocalCode(code);
  const [view, setView] = useState<ParticipantView | null>(null);
  const [online, setOnline] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<{ roundSeq: number; answer: string | number } | null>(null);
  const current = useRef<ParticipantView | null>(null);

  const show = useCallback((v: ParticipantView) => {
    if (current.current && v.version < current.current.version) return;
    current.current = v;
    setView(v);
  }, []);

  useEffect(() => {
    if (!local) return;
    const sync = () => {
      const r = readLocal(code);
      if (r) {
        current.current = null;
        show(toParticipantView(r, playerId));
      }
    };
    sync();
    return watchLocal(code, sync);
  }, [code, local, playerId, show]);

  usePoll(async () => {
    const known = current.current;
    try {
      const q = new URLSearchParams();
      if (playerId) q.set("p", playerId);
      if (known) q.set("v", String(known.version));
      const data = await call<{ view?: ParticipantView }>(`/api/rooms/${code}?${q}`);
      setOnline(true);
      if (data.view) show(data.view);
    } catch (e) {
      if (e instanceof HttpError && e.status === 404) {
        setError(e.message);
        return null;
      }
      setOnline(false);
      return 2500;
    }
    // Spread phones out a little so a full room does not ask at the same instant.
    return PACE[current.current?.status ?? "LOBBY"] + Math.random() * 400;
  }, !local && Boolean(playerId));

  const answer = useCallback(async (value: string | number) => {
    const v = current.current;
    if (!v || !playerId) return;
    const body = { playerId, roundSeq: v.roundSeq, answer: value };
    setPending({ roundSeq: v.roundSeq, answer: value });
    if (local) {
      const r = readLocal(code);
      if (r) writeLocal(addAnswer(r, body, Date.now()).room);
      return;
    }
    for (let i = 0; i < 5; i++) {
      try {
        const data = await call<{ view: ParticipantView }>(`/api/rooms/${code}/answers`, post(body));
        setOnline(true);
        show(data.view);
        return;
      } catch (e) {
        if (e instanceof HttpError && e.status < 500) {
          setPending(null);
          return;
        }
        setOnline(false);
        await new Promise((r) => setTimeout(r, 500 * (i + 1)));
      }
    }
    setPending(null);
  }, [code, local, playerId, show]);

  const mine = view?.myAnswer?.answer ?? (pending && pending.roundSeq === view?.roundSeq ? pending.answer : undefined);
  return { view, answer, mine, online, error };
}

// ---------- demo ----------
const CAST: [string, string, string][] = [
  ["نور", "⚡", "حماس"], ["ليث", "🦁", "فضول"], ["سارة", "🌟", "حماس"], ["آدم", "🚀", "تركيز"], ["ريم", "💎", "امتنان"],
  ["آسر", "🎯", "فضول"], ["مايا", "🎨", "حماس"], ["يوسف", "🦊", "هدوء"], ["هند", "🌸", "أمل"],
];

export function createDemo(session: SparkSession, me: { id: string; nickname: string; avatar: string }): string {
  const code = `demo-${uid().slice(0, 6)}`;
  writeLocal(addPlayer(newRoom({ code, now: Date.now(), session, mode: "demo" }), me, Date.now()).room);
  CAST.forEach(([nickname, avatar], i) =>
    setTimeout(() => {
      const r = readLocal(code);
      if (r) writeLocal(addPlayer(r, { id: `sim-${i}`, nickname, avatar }, Date.now()).room);
    }, 500 + i * 350)
  );
  return code;
}

/** Simulated group for one round. Returns a cancel function. */
export function simulateRound(code: string): () => void {
  const room = readLocal(code);
  const round = room?.currentRound;
  if (!room || !round) return () => {};
  const n = round.optionsAr?.length ?? 0;
  const timers = room.players.filter((p) => p.id.startsWith("sim-")).map((p, i) => {
    let answer: string | number;
    if (!n || roomActivity(room).type === "WORD_CLOUD") answer = CAST[i % CAST.length][2];
    else if (typeof round.correctAnswer === "number") answer = Math.random() < 0.62 ? round.correctAnswer : Math.floor(Math.random() * n);
    else answer = Math.floor(Math.random() ** 1.6 * n);
    return setTimeout(() => {
      const r = readLocal(code);
      if (r) writeLocal(addAnswer(r, { playerId: p.id, roundSeq: room.roundSeq, answer }, Date.now()).room);
    }, 1200 + Math.random() * 5500);
  });
  return () => timers.forEach(clearTimeout);
}
