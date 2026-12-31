// Turns a facilitator's brief into a timed session plan.
// Constraints (audience, phones) are never traded away for a better score.

import { Activity, AudienceType, EnergyLevel, SessionRhythmStage, SessionStage, SparkSession } from "@/types";
import { ACTIVITIES } from "@/data/activities";

export type SessionGoal =
  | "icebreaker" | "cooperation" | "energizer" | "laughter" | "discussion"
  | "learning" | "faith" | "arabic" | "creativity" | "reflection";

export interface SessionBrief {
  participants: number;
  minutes: number;
  goal: SessionGoal;
  audience: AudienceType;
  /** Energy of the group right now, not the energy wanted. */
  energy: EnergyLevel;
  phones: boolean;
}

export const DEFAULT_BRIEF: SessionBrief = {
  participants: 25, minutes: 30, goal: "icebreaker", audience: "adults", energy: "medium", phones: true,
};

export const GOALS: { id: SessionGoal; labelAr: string; titleAr: string }[] = [
  { id: "icebreaker", labelAr: "يتعارفوا", titleAr: "جلسة تعارف" },
  { id: "cooperation", labelAr: "يتعاونوا كفريق", titleAr: "جلسة بناء فريق" },
  { id: "energizer", labelAr: "يستعيدوا طاقتهم", titleAr: "جلسة تنشيط" },
  { id: "laughter", labelAr: "يضحكوا ويمرحوا", titleAr: "جلسة مرح" },
  { id: "discussion", labelAr: "يتحاوروا بعمق", titleAr: "جلسة حوار" },
  { id: "learning", labelAr: "يتعلموا بالتحدي", titleAr: "جلسة معرفة" },
  { id: "faith", labelAr: "يتدبروا ويزدادوا إيماناً", titleAr: "جلسة قرآن وقيم" },
  { id: "arabic", labelAr: "يستمتعوا بالعربية", titleAr: "جلسة لغة الضاد" },
  { id: "creativity", labelAr: "يبدعوا أفكاراً", titleAr: "جلسة إبداع" },
  { id: "reflection", labelAr: "يتأملوا ويختموا", titleAr: "جلسة تأمل وختام" },
];

export const STAGE_LABELS: Record<SessionRhythmStage, string> = {
  ICEBREAKER: "كسر الجليد",
  ENERGY: "رفع الطاقة",
  TEAMWORK: "عمل جماعي",
  LEARNING: "تعلّم",
  DISCUSSION: "حوار",
  CREATIVE: "إبداع",
  VALUES: "قيم",
  REFLECTION: "تأمل",
  CLOSING: "ختام",
};

/** Seeded generator: same seed, same plan; new seed, a genuinely different plan. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CORE: Record<SessionGoal, SessionRhythmStage[]> = {
  icebreaker: ["ICEBREAKER", "TEAMWORK"],
  cooperation: ["TEAMWORK", "DISCUSSION"],
  energizer: ["ENERGY", "TEAMWORK"],
  laughter: ["ENERGY", "CREATIVE"],
  discussion: ["DISCUSSION", "VALUES"],
  learning: ["LEARNING", "DISCUSSION"],
  faith: ["LEARNING", "VALUES"],
  arabic: ["LEARNING", "CREATIVE"],
  creativity: ["CREATIVE", "DISCUSSION"],
  reflection: ["DISCUSSION", "VALUES"],
};

const WEIGHT: Record<SessionRhythmStage, number> = {
  ICEBREAKER: 5, ENERGY: 5, TEAMWORK: 8, LEARNING: 8, DISCUSSION: 7, CREATIVE: 8, VALUES: 7, REFLECTION: 4, CLOSING: 4,
};

function planStages({ minutes, goal, energy }: SessionBrief): SessionRhythmStage[] {
  const [core, second] = CORE[goal];
  let plan: SessionRhythmStage[];
  if (minutes <= 7) plan = [goal === "reflection" ? "CLOSING" : core];
  else if (minutes <= 14) plan = [energy === "high" ? "ENERGY" : "ICEBREAKER", core];
  else if (minutes <= 22) plan = ["ICEBREAKER", core, "CLOSING"];
  else if (minutes <= 35) plan = ["ICEBREAKER", "ENERGY", core, second, "CLOSING"];
  else if (minutes <= 50) plan = ["ICEBREAKER", "ENERGY", core, second, "ENERGY", "CLOSING"];
  else plan = ["ICEBREAKER", "ENERGY", core, second, "ENERGY", core, "DISCUSSION", "CLOSING"];
  // An energetic group does not need warming up twice; the same beat never plays back to back.
  if (energy === "high" && plan.length > 4) plan = plan.filter((s, i) => !(s === "ENERGY" && i === 1));
  return plan.filter((s, i) => s !== plan[i - 1]);
}

function suits(act: Activity, stage: SessionRhythmStage, goal: SessionGoal): boolean {
  switch (stage) {
    case "ICEBREAKER":
      return ["ICEBREAKER", "SOCIAL"].includes(act.category) || ["icebreaker", "silence_breaker"].includes(act.goal);
    case "ENERGY":
      return act.energy === "high" && (act.requiresMovement || ["energizer", "laughter", "competition"].includes(act.goal));
    case "TEAMWORK":
      return act.category === "TEAM" || act.goal === "cooperation";
    case "LEARNING":
      if (goal === "faith") return Boolean(act.faithContent || act.category === "ISLAMIC" || act.goal === "faith");
      if (goal === "arabic") return isArabic(act);
      return ["QUIZ", "TRIVIA", "GUESSING", "MEMORY"].includes(act.category) || act.goal === "learning" || act.type === "QUICK_QUIZ";
    case "VALUES":
      return act.goal === "faith" || ["values-auction", "islamic-values-scenarios"].includes(act.slug);
    case "CREATIVE":
      return act.category === "CREATIVE" || act.goal === "creativity";
    case "DISCUSSION":
      return act.category === "DISCUSSION" || act.goal === "discussion";
    case "REFLECTION":
    case "CLOSING":
      return act.category === "REFLECTION" || act.goal === "reflection" || ["kids-gratitude-garden", "gratitude-wall"].includes(act.slug);
  }
}

export function isArabic(act: Activity): boolean {
  return Boolean(act.languageContent || act.tags?.includes("arabic") || act.category === "ARABIC");
}

export function allowed(act: Activity, b: Pick<SessionBrief, "audience" | "phones">): boolean {
  if (!b.phones && act.requiresPhone) return false;
  if (b.audience === "kids") return act.audience === "kids" || act.audience === "mixed";
  if (b.audience === "mixed") return act.audience !== "kids" || act.maxAge >= 9;
  return act.audience !== "kids";
}

const ENERGY_RANK: Record<EnergyLevel, number> = { calm: 0, medium: 1, high: 2 };

function score(act: Activity, stage: SessionRhythmStage, b: SessionBrief, minutes: number): number {
  let s = 0;
  if (suits(act, stage, b.goal)) s += 100;
  if (act.goal === b.goal) s += 20;
  if (b.participants < act.minPlayers) s -= 80;
  if (b.participants > act.maxPlayers) s -= 60;
  // Phone activities scale down by rounds; phone-free ones need their full time.
  const over = act.duration - minutes;
  if (over > 0) s -= act.requiresPhone ? over * 2 : over * 8;
  if (act.requiresMaterials) s -= 25;
  if (b.audience === "mixed" && act.audience === "kids") s -= 25;
  // Unrelated themes should not surprise the room.
  if (act.goal === "faith" && b.goal !== "faith" && stage !== "VALUES") s -= 40;
  if (stage === "ICEBREAKER") {
    const comfortable = b.energy === "calm" ? 1 : 2;
    s -= Math.abs(ENERGY_RANK[act.energy] - comfortable) * 8;
  }
  if (stage === "CLOSING") s -= ENERGY_RANK[act.energy] * 10;
  return s;
}

const SECONDS_BETWEEN_ROUNDS = 20;

/** Rounds of an activity that realistically fit, including reading the results aloud. */
export function roundsThatFit(act: Activity, minutes: number): number {
  const rounds = act.rounds?.length ?? 0;
  if (!rounds) return 1;
  let left = minutes * 60;
  let n = 0;
  for (const r of act.rounds!) {
    left -= (r.timeLimit ?? 20) + SECONDS_BETWEEN_ROUNDS;
    if (left < 0) break;
    n++;
  }
  return Math.max(1, n);
}

/** Split `total` whole minutes by weight. Every part gets at least one minute and the sum is exact. */
export function splitMinutes(total: number, weights: number[]): number[] {
  if (!weights.length) return [];
  const sum = weights.reduce((a, b) => a + b, 0);
  const exact = weights.map((w) => (w / sum) * total);
  const parts = exact.map((x) => Math.max(1, Math.floor(x)));
  const byRemainder = exact.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0]);
  let diff = total - parts.reduce((a, b) => a + b, 0);
  for (let k = 0; diff > 0; k++, diff--) parts[byRemainder[k % parts.length][1]]++;
  while (diff < 0) {
    const i = parts.indexOf(Math.max(...parts));
    if (parts[i] <= 1) break;
    parts[i]--;
    diff++;
  }
  return parts;
}

const TIPS: Record<SessionRhythmStage, string> = {
  ICEBREAKER: "شارك أنت أولاً. إجابتك العفوية تمنح الجميع إذناً بالمشاركة.",
  ENERGY: "ارفع صوتك وقصّر الشرح: ابدأ بعد 20 ثانية من التعليمات.",
  TEAMWORK: "وزّع الأشخاص عشوائياً حتى لا يجلس الأصدقاء معاً.",
  LEARNING: "بعد كشف الجواب اسأل «لماذا؟» قبل أن تقرأ الشرح.",
  DISCUSSION: "اترك خمس ثوانٍ من الصمت بعد السؤال. أفضل الإجابات تأتي متأخرة.",
  CREATIVE: "امنع التقييم أثناء التوليد: كل فكرة تُقبل ثم نختار.",
  VALUES: "اسأل عن موقف حقيقي مرّ بهم، لا عن رأي عام.",
  REFLECTION: "اكتفِ بجواب واحد من كل شخص، دون تعليق.",
  CLOSING: "اختم بفعل واحد محدد يمكن تنفيذه غداً.",
};

function why(act: Activity, stage: SessionRhythmStage, b: SessionBrief): string {
  const bits: string[] = [];
  if (!b.phones) bits.push("لا يحتاج هواتف");
  if (b.participants > 30 && act.maxPlayers >= b.participants) bits.push(`يستوعب ${b.participants} شخصاً`);
  else if (b.participants <= 8 && act.minPlayers <= b.participants) bits.push("يناسب مجموعة صغيرة");
  if (stage === "ICEBREAKER" && b.energy === "calm") bits.push("بداية لطيفة لمجموعة هادئة");
  if (stage === "ENERGY" && act.requiresMovement) bits.push("يحرّك الأجسام قبل العقول");
  if (stage === "CLOSING") bits.push("يهدّئ الإيقاع ويثبّت الأثر");
  return bits.slice(0, 2).join("، ");
}

export function makeStage(
  act: Activity, stage: SessionRhythmStage, minutes: number, order: number, brief: SessionBrief
): SessionStage {
  return {
    id: `stage-${order}-${act.slug}`,
    order,
    stageType: stage,
    titleAr: act.titleAr,
    subtitleAr: act.taglineAr,
    timeRange: "",
    durationMinutes: minutes,
    activity: act,
    roundsLimit: act.requiresPhone ? roundsThatFit(act, minutes) : undefined,
    facilitatorTipAr: TIPS[stage],
    nowInstructionAr: act.instructions.hostAr[0] ?? "",
    nextInstructionAr: "",
    whyAr: why(act, stage, brief),
  };
}

/** Recompute order, clock ranges and total after any edit to the plan. */
export function retime(stages: SessionStage[]): { stages: SessionStage[]; total: number } {
  let t = 0;
  const out = stages.map((s, i) => {
    const from = t;
    t += s.durationMinutes;
    return {
      ...s,
      order: i + 1,
      timeRange: `${from}–${t}`,
      roundsLimit: s.activity.requiresPhone ? roundsThatFit(s.activity, s.durationMinutes) : undefined,
    };
  });
  return { stages: out, total: t };
}

export function rankActivities(
  brief: SessionBrief, stage: SessionRhythmStage, minutes: number, exclude: Set<string>, random: () => number = () => 0
): Activity[] {
  return ACTIVITIES.filter((a) => allowed(a, brief) && !exclude.has(a.slug))
    .map((act) => ({ act, s: score(act, stage, brief, minutes) + random() * 28 }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.act);
}

export function stageTypeFor(act: Activity): SessionRhythmStage {
  const order: SessionRhythmStage[] = ["CLOSING", "TEAMWORK", "ICEBREAKER", "DISCUSSION", "VALUES", "CREATIVE", "ENERGY", "LEARNING"];
  return order.find((s) => suits(act, s, isArabic(act) ? "arabic" : "learning")) ?? "ENERGY";
}

export function generateSession(input: SessionBrief, seed = 1): SparkSession {
  const brief = {
    ...input,
    participants: Math.min(500, Math.max(2, Math.round(input.participants || 20))),
    minutes: Math.min(180, Math.max(3, Math.round(input.minutes || 30))),
  };
  const random = rng(seed);
  const types = planStages(brief);
  const minutes = splitMinutes(brief.minutes, types.map((t) => WEIGHT[t]));
  const used = new Set<string>();
  const raw = types.map((type, i) => {
    const act = rankActivities(brief, type, minutes[i], used, random)[0] ?? ACTIVITIES.find((a) => allowed(a, brief))!;
    used.add(act.slug);
    return makeStage(act, type, minutes[i], i + 1, brief);
  });
  const { stages, total } = retime(raw);
  return {
    id: `s-${seed}`,
    titleAr: brief.audience === "kids" && brief.goal !== "faith" ? "جلسة الأبطال الصغار" : GOALS.find((g) => g.id === brief.goal)!.titleAr,
    audience: brief.audience,
    participantCount: brief.participants,
    totalDuration: total,
    goal: brief.goal,
    energy: brief.energy,
    requiresPhone: stages.some((s) => s.activity.requiresPhone),
    requiresScreen: true,
    stages,
    createdAt: 0,
  };
}

/**
 * Time Rescue: make what is left fit the minutes that are left.
 * The closing is protected; middle stages are dropped before any stage is cut below two minutes.
 */
export function fitSessionToTime(
  session: SparkSession, fromIndex: number, minutes: number
): { session: SparkSession; messageAr: string } {
  const done = session.stages.slice(0, fromIndex);
  let rest = session.stages.slice(fromIndex);
  if (!rest.length) return { session, messageAr: "لم يبق في الخطة ما نختصره." };
  const dropped: string[] = [];
  while (rest.length > 1 && minutes / rest.length < 2) {
    // Keep the stage that is running (first) and the closing (last).
    const at = rest.length > 2 ? rest.length - 2 : fromIndex < session.stages.length && rest.length === 2 ? 1 : 0;
    dropped.push(rest[at].titleAr);
    rest = rest.filter((_, i) => i !== at);
  }
  const parts = splitMinutes(Math.max(minutes, rest.length), rest.map((s) => s.durationMinutes));
  const { stages, total } = retime([...done, ...rest.map((s, i) => ({ ...s, durationMinutes: parts[i] }))]);
  return {
    session: { ...session, stages, totalDuration: total },
    messageAr: dropped.length
      ? `أعدنا توزيع الخطة على ${minutes} دقيقة، وتجاوزنا: ${dropped.reverse().join("، ")}.`
      : `أعدنا توزيع الخطة على ${minutes} دقيقة دون حذف أي مرحلة.`,
  };
}

/** Rescue Mode: three quick, different ways to change the state of the room. */
export function rescueOptions(ctx: {
  audience: AudienceType; phones: boolean; participants: number; exclude: string[]; seed: number;
}): { activity: Activity; whyAr: string }[] {
  const random = rng(ctx.seed);
  const used = new Set(ctx.exclude);
  const pick = (test: (a: Activity) => boolean) => {
    const pool = ACTIVITIES.filter(
      (a) => allowed(a, ctx) && !used.has(a.slug) && !a.requiresMaterials && a.duration <= 10 && test(a) &&
        (ctx.participants < 2 || (ctx.participants >= a.minPlayers && ctx.participants <= a.maxPlayers))
    );
    const act = pool[Math.floor(random() * pool.length)];
    if (act) used.add(act.slug);
    return act;
  };
  const out: { activity: Activity; whyAr: string }[] = [];
  const add = (activity: Activity | undefined, whyAr: string) => activity && out.push({ activity, whyAr });
  add(pick((a) => a.requiresMovement && a.energy === "high"), "حرّكهم: الوقوف وحده يوقظ القاعة.");
  add(pick((a) => a.goal === "laughter"), "أضحكهم: الضحك المشترك يعيد الانتباه.");
  if (ctx.phones) add(pick((a) => a.requiresPhone && a.energy === "high"), "تحدّهم: سؤال وثوانٍ معدودة.");
  while (out.length < 3) {
    const extra = pick((a) => a.energy !== "calm");
    if (!extra) break;
    add(extra, "غيّر الإيقاع بنشاط سريع بلا تحضير.");
  }
  return out;
}
