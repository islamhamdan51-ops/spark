// The rules of a SPARK room, as pure functions.
// The server is the authority; the host screen runs the same code optimistically,
// and the demo and phone-free rooms run it entirely in the browser.

import { Activity, EnergyLevel, ParticipantView, Player, PlayerAnswer, RoomState, SparkSession } from "@/types";
import { ACTIVITIES, getActivityBySlug } from "@/data/activities";
import { fitSessionToTime, roundsThatFit } from "./session-engine";

export const COUNTDOWN_MS = 3000;
export const MAX_PLAYERS = 300;
export const MAX_NICKNAME = 18;
export const MAX_TEXT_ANSWER = 30;
const LATE_ANSWER_GRACE_MS = 2500;

export type HostOp =
  | { type: "start" }
  | { type: "launch"; index: number }
  | { type: "results" }
  | { type: "next" }
  | { type: "finishActivity" }
  | { type: "goStage"; index: number }
  | { type: "detour"; slug: string; rounds?: number }
  | { type: "pulse"; level: EnergyLevel }
  | { type: "fitTime"; minutes: number }
  | { type: "kick"; playerId: string }
  | { type: "end" };

export function newRoom(input: {
  code: string;
  now: number;
  slug?: string;
  session?: SparkSession;
  mode?: RoomState["mode"];
}): RoomState {
  const { code, now, session, mode = "live" } = input;
  const first = session?.stages[0];
  const activity = first?.activity ?? getActivityBySlug(input.slug ?? "") ?? ACTIVITIES[0];
  return {
    code,
    version: 1,
    createdAt: now,
    updatedAt: now,
    mode,
    status: "LOBBY",
    activitySlug: activity.slug,
    roundsLimit: first?.roundsLimit,
    currentRoundIndex: 0,
    roundSeq: 0,
    phaseStartedAt: now,
    roundTimer: 0,
    players: [],
    answers: [],
    session,
    stageIndex: 0,
    completedStages: [],
    extraActivities: [],
    pulses: [],
    stats: [],
    recentOps: [],
  };
}

export function roomActivity(room: RoomState): Activity {
  const planned = room.session?.stages[room.stageIndex]?.activity;
  if (planned && planned.slug === room.activitySlug) return planned;
  return getActivityBySlug(room.activitySlug) ?? ACTIVITIES[0];
}

/** Phone activities need both the flag and something to answer. */
export function usesPhones(activity: Activity): boolean {
  return activity.requiresPhone && Boolean(activity.rounds?.length);
}

export function totalRounds(room: RoomState): number {
  const available = roomActivity(room).rounds?.length ?? 0;
  return Math.max(1, Math.min(available || 1, room.roundsLimit ?? available ?? 1));
}

function begin(room: RoomState, now: number): RoomState {
  const phones = usesPhones(roomActivity(room));
  return {
    ...room,
    status: phones ? "COUNTDOWN" : "FACILITATING",
    currentRoundIndex: 0,
    currentRound: undefined,
    answers: [],
    phaseStartedAt: now,
    startedAt: room.startedAt ?? now,
  };
}

/** Close the open round: award points and record evidence. Safe to call in any state. */
function closeRound(room: RoomState): RoomState {
  if (room.status !== "PLAYING_ROUND" || !room.currentRound) return room;
  const scored = room.currentRound.correctAnswer !== undefined;
  const pointsBy = new Map(room.answers.map((a) => [a.playerId, a.points]));
  return {
    ...room,
    status: "ROUND_RESULTS",
    players: room.players.map((p) => ({ ...p, score: p.score + (pointsBy.get(p.id) ?? 0) })),
    stats: [
      ...room.stats,
      {
        activitySlug: room.activitySlug,
        activityTitleAr: roomActivity(room).titleAr,
        stageIndex: room.isDetour ? -1 : room.stageIndex,
        answered: room.answers.length,
        expected: Math.max(room.players.length, room.answers.length),
        correct: scored ? room.answers.filter((a) => a.isCorrect).length : undefined,
      },
    ],
  };
}

function finishActivity(input: RoomState): RoomState {
  const room = closeRound(input);
  if (room.status === "ACTIVITY_DONE" || room.status === "SESSION_DONE" || room.status === "LOBBY") return room;
  const completedStages =
    room.isDetour || room.completedStages.includes(room.stageIndex)
      ? room.completedStages
      : [...room.completedStages, room.stageIndex];
  return { ...room, status: "ACTIVITY_DONE", completedStages };
}

function reduce(room: RoomState, op: HostOp, now: number): RoomState {
  switch (op.type) {
    case "start":
      return room.status === "LOBBY" || room.status === "ACTIVITY_DONE" ? begin(room, now) : room;

    case "launch": {
      const activity = roomActivity(room);
      const round = activity.rounds?.[op.index];
      if (!round || op.index >= totalRounds(room)) return room;
      return {
        ...room,
        status: "PLAYING_ROUND",
        currentRoundIndex: op.index,
        currentRound: round,
        roundSeq: room.roundSeq + 1,
        roundTimer: round.timeLimit ?? 20,
        phaseStartedAt: now,
        answers: [],
      };
    }

    case "results":
      return closeRound(room);

    case "next": {
      if (room.status !== "ROUND_RESULTS") return room;
      const next = room.currentRoundIndex + 1;
      return next < totalRounds(room) ? reduce(room, { type: "launch", index: next }, now) : finishActivity(room);
    }

    case "finishActivity":
      return finishActivity(room);

    case "goStage": {
      const stage = room.session?.stages[op.index];
      if (!stage) return room;
      const closed = room.status === "LOBBY" ? room : finishActivity(room);
      return begin(
        {
          ...closed,
          stageIndex: op.index,
          activitySlug: stage.activity.slug,
          roundsLimit: stage.roundsLimit,
          isDetour: false,
          notice: undefined,
        },
        now
      );
    }

    case "detour": {
      const activity = getActivityBySlug(op.slug);
      if (!activity) return room;
      const closed = finishActivity(room);
      return begin(
        {
          ...closed,
          activitySlug: activity.slug,
          roundsLimit: op.rounds,
          isDetour: Boolean(room.session),
          extraActivities: [...closed.extraActivities, { titleAr: activity.titleAr, slug: activity.slug }],
          notice: undefined,
        },
        now
      );
    }

    case "pulse":
      return {
        ...room,
        pulses: [
          ...room.pulses,
          { timestamp: now, level: op.level, stageIndex: room.stageIndex, stageTitleAr: roomActivity(room).titleAr },
        ].slice(-60),
      };

    case "fitTime": {
      const minutes = Math.min(180, Math.max(1, Math.round(op.minutes)));
      if (!room.session) {
        const played = room.status === "LOBBY" ? 0 : room.currentRoundIndex + 1;
        const limit = Math.max(1, played + roundsThatFit(roomActivity(room), minutes));
        return { ...room, roundsLimit: limit, notice: `ضبطنا النشاط ليكتمل خلال ${minutes} دقيقة.` };
      }
      const from = room.status === "ACTIVITY_DONE" ? room.stageIndex + 1 : room.stageIndex;
      const fit = fitSessionToTime(room.session, from, minutes);
      const current = fit.session.stages[room.stageIndex];
      const inPlannedActivity = !room.isDetour && room.status !== "ACTIVITY_DONE";
      return {
        ...room,
        session: fit.session,
        notice: fit.messageAr,
        roundsLimit:
          inPlannedActivity && current?.roundsLimit
            ? Math.max(room.status === "LOBBY" ? 1 : room.currentRoundIndex + 1, current.roundsLimit)
            : room.roundsLimit,
      };
    }

    case "kick":
      return {
        ...room,
        players: room.players.filter((p) => p.id !== op.playerId),
        answers: room.answers.filter((a) => a.playerId !== op.playerId),
      };

    case "end":
      return { ...finishActivity(room), status: "SESSION_DONE", endedAt: room.endedAt ?? now };
  }
}

function touch(room: RoomState, now: number): RoomState {
  return { ...room, version: room.version + 1, updatedAt: now };
}

export function applyHostOp(room: RoomState, op: HostOp, opId: string, now: number): RoomState {
  if (room.recentOps.includes(opId)) return room;
  return touch({ ...reduce(room, op, now), recentOps: [...room.recentOps, opId].slice(-20) }, now);
}

export function cleanNickname(raw: unknown): string {
  return String(raw ?? "").replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e<>]/g, "").replace(/\s+/g, " ").trim().slice(0, MAX_NICKNAME);
}

export function addPlayer(
  room: RoomState,
  input: { id: string; nickname: string; avatar: string },
  now: number
): { room: RoomState; player?: Player; error?: string } {
  const existing = room.players.find((p) => p.id === input.id);
  if (existing) return { room, player: existing };
  const base = cleanNickname(input.nickname);
  if (!base) return { room, error: "اكتب اسماً مستعاراً للمشاركة." };
  if (room.status === "SESSION_DONE") return { room, error: "انتهت هذه الجلسة. اطلب من الميسّر رمزاً جديداً." };
  if (room.players.length >= MAX_PLAYERS) return { room, error: "اكتمل عدد المشاركين في هذه الغرفة." };

  // Two people called "نور" are two people: number the second instead of merging them.
  const taken = new Set(room.players.map((p) => p.nickname));
  let nickname = base;
  for (let n = 2; taken.has(nickname); n++) nickname = `${base} ${n}`;

  const player: Player = { id: input.id, nickname, avatar: String(input.avatar || "⚡").slice(0, 8), joinedAt: now, score: 0 };
  return { room: touch({ ...room, players: [...room.players, player] }, now), player };
}

export function addAnswer(
  room: RoomState,
  input: { playerId: string; roundSeq: number; answer: unknown },
  now: number
): { room: RoomState; accepted: boolean } {
  const reject = { room, accepted: false };
  const round = room.currentRound;
  if (room.status !== "PLAYING_ROUND" || !round || input.roundSeq !== room.roundSeq) return reject;
  if (!room.players.some((p) => p.id === input.playerId)) return reject;
  const elapsed = now - room.phaseStartedAt;
  if (elapsed > room.roundTimer * 1000 + LATE_ANSWER_GRACE_MS) return reject;
  // The first answer stands; a retry of it is a success, not an error.
  if (room.answers.some((a) => a.playerId === input.playerId)) return { room, accepted: true };

  let answer: string | number;
  if (typeof input.answer === "number") {
    if (!Number.isInteger(input.answer) || input.answer < 0 || input.answer >= (round.optionsAr?.length ?? 0)) return reject;
    answer = input.answer;
  } else {
    answer = String(input.answer ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, MAX_TEXT_ANSWER);
    if (!answer) return reject;
  }

  const isCorrect = round.correctAnswer === undefined ? undefined : answer === round.correctAnswer;
  const speed = Math.max(0, 1 - elapsed / (room.roundTimer * 1000));
  const entry: PlayerAnswer = {
    playerId: input.playerId,
    roundSeq: room.roundSeq,
    answer,
    answeredAt: now,
    isCorrect,
    points: isCorrect ? 100 + Math.round(speed * 50) : 0,
  };
  return { room: touch({ ...room, answers: [...room.answers, entry] }, now), accepted: true };
}

export function countVotes(room: Pick<RoomState, "currentRound" | "answers">): number[] {
  return (room.currentRound?.optionsAr ?? []).map((_, i) => room.answers.filter((a) => a.answer === i).length);
}

export function toParticipantView(room: RoomState, playerId: string | null): ParticipantView {
  const activity = roomActivity(room);
  const me = room.players.find((p) => p.id === playerId) ?? null;
  const open = room.status === "PLAYING_ROUND";
  const round = room.currentRound && { ...room.currentRound };
  if (round && open) {
    delete round.correctAnswer;
    delete round.explanationAr;
    delete round.statements;
  }
  const isScored = Boolean(activity.rounds?.some((r) => r.correctAnswer !== undefined)) && usesPhones(activity);
  return {
    code: room.code,
    version: room.version,
    status: room.status,
    activityTitleAr: activity.titleAr,
    activityType: activity.type,
    round,
    roundIndex: room.currentRoundIndex,
    totalRounds: totalRounds(room),
    roundSeq: room.roundSeq,
    phaseStartedAt: room.phaseStartedAt,
    roundTimer: room.roundTimer,
    playerCount: room.players.length,
    me,
    myAnswer: me ? room.answers.find((a) => a.playerId === me.id) : undefined,
    rank: me ? 1 + room.players.filter((p) => p.score > me.score).length : undefined,
    votes: room.status === "ROUND_RESULTS" ? countVotes(room) : undefined,
    isScored,
  };
}
