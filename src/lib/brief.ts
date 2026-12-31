// Reads a plain Arabic sentence into a session brief.
// Rule-based on purpose: instant, free, private, and it works offline.

import { DEFAULT_BRIEF, SessionBrief, SessionGoal } from "./session-engine";

export function normalizeArabic(s: string): string {
  return s
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const NUMBER_WORDS: [RegExp, number][] = [
  [/(?<= )(?:خمسه عشر)(?= )/g, 15], [/(?<= )(?:اثنا عشر|اثني عشر)(?= )/g, 12],
  [/(?<= )(?:عشرون|عشرين)(?= )/g, 20], [/(?<= )(?:ثلاثون|ثلاثين)(?= )/g, 30], [/(?<= )(?:اربعون|اربعين)(?= )/g, 40], [/(?<= )(?:خمسون|خمسين)(?= )/g, 50],
  [/(?<= )(?:ستون|ستين)(?= )/g, 60], [/(?<= )(?:ثمانين)(?= )/g, 80], [/(?<= )(?:مئه|مائه|ميه)(?= )/g, 100],
  [/(?<= )(?:خمس(ه)?)(?= )/g, 5], [/(?<= )(?:ست(ه)?)(?= )/g, 6], [/(?<= )(?:سبع(ه)?)(?= )/g, 7], [/(?<= )(?:ثمان(يه|ي)?)(?= )/g, 8], [/(?<= )(?:تسع(ه)?)(?= )/g, 9], [/(?<= )(?:عشر(ه)?)(?= )/g, 10],
];

const GOAL_WORDS: [SessionGoal, RegExp][] = [
  ["faith", /قران|ايمان|سيره|رمضان|تدبر|اسلامي|حديث نبوي|ديني/],
  ["arabic", /اللغه العربيه|بالعربيه|العربيه|نحو|املاء|الضاد|مفردات/],
  ["icebreaker", /تعارف|يتعرف|كسر الجليد|كسر الجمود|لا يعرف|ما يعرف|جدد|اول لقاء/],
  ["cooperation", /تعاون|يتعاون|فريق|فرق|تماسك/],
  ["energizer", /تنشيط|رفع الطاق|طاقتهم|ملل|مللوا|يصحصح|ينشط|حماس/],
  ["laughter", /ضحك|يضحك|مرح(?!ب|ل)|متعه|ترفيه|تسليه/],
  ["discussion", /نقاش|يناقش|حوار|يتحاور|راي/],
  ["creativity", /ابداع|يبدع|افكار|عصف|ابتكار/],
  ["learning", /تعلم|يتعلم|معلومات|مسابقه|معرفه|ثقافه|اختبار|مراجعه|درس/],
  ["reflection", /تامل|ختام|تقييم|يقيم|امتنان/],
];

export interface ParsedBrief {
  brief: SessionBrief;
  /** Fields the sentence actually mentioned; the rest are defaults the user should be able to see. */
  found: (keyof SessionBrief)[];
}

export function parseBrief(text: string, base: SessionBrief = DEFAULT_BRIEF): ParsedBrief {
  let t = ` ${normalizeArabic(text)} `;
  for (const [re, n] of NUMBER_WORDS) t = t.replace(re, String(n));
  const brief: SessionBrief = { ...base };
  const found: (keyof SessionBrief)[] = [];
  const set = <K extends keyof SessionBrief>(k: K, v: SessionBrief[K]) => {
    brief[k] = v;
    if (!found.includes(k)) found.push(k);
  };

  // Time first, and removed from the sentence, so "15 دقيقة" is never read as 15 people.
  const phrases: [RegExp, number][] = [
    [/ساعه ونصف/, 90], [/ساعه الا ربع/, 45], [/نصف ساعه|نص ساعه/, 30], [/ربع ساعه/, 15], [/ثلث ساعه/, 20], [/ساعتين|ساعتان/, 120],
  ];
  const phrase = phrases.find(([re]) => re.test(t));
  const mins = t.match(/(\d+)\s*(دقيقه|دقايق|دقائق|دقيقة|د|min\w*)(?=\s)/);
  const hours = t.match(/(\d+)\s*(ساعات|ساعه)/);
  if (phrase) { set("minutes", phrase[1]); t = t.replace(phrase[0], " "); }
  else if (mins) { set("minutes", Number(mins[1])); t = t.replace(mins[0], " "); }
  else if (hours) { set("minutes", Number(hours[1]) * 60); t = t.replace(hours[0], " "); }
  else if (/\sساعه\s/.test(t)) set("minutes", 60);
  if (found.includes("minutes")) brief.minutes = Math.min(180, Math.max(3, brief.minutes));

  // Ages are not head counts.
  const ages = t.match(/(?:عمر\w*|اعمار\w*|سن)\s*(?:من\s*)?(\d+)|(\d+)\s*(?:الي|حتي|و)?\s*\d*\s*(?:سنه|سنوات|سنين|عام|اعوام)/);
  const age = ages ? Number(ages[1] ?? ages[2]) : null;
  t = t.replace(/(?:عمر\w*|اعمار\w*|سن)\s*(?:من\s*)?\d+(?:\s*(?:الي|حتي|و)?\s*\d+)?|\d+(?:\s*(?:الي|حتي|و)?\s*\d+)?\s*(?:سنه|سنوات|سنين|عام|اعوام)/g, " ");
  const people = t.match(/(\d+)/);
  if (people) set("participants", Math.min(500, Math.max(2, Number(people[1]))));

  if (/اطفال|طفل|طفله|صغار|روضه|ابتدائي|براعم/.test(t) || (age !== null && age < 13)) set("audience", "kids");
  else if (/عائل|اسره|اسري|عيله|مختلط/.test(t)) set("audience", "mixed");
  else if (/موظف|متطوع|شباب|طلاب جامع|مدرب|كبار|فريق عمل|زملاء/.test(t)) set("audience", "adults");

  const phoneWord = "(?:ال)?(?:هاتف|هواتف|جوال|جوالات|موبايل\\w*|تلفون\\w*|تليفون\\w*|شاشه|شاشات|اجهزه)";
  if (new RegExp(`(?:بدون|بلا|دون|من غير|لا اريد|ما اريد|ليس|لا يوجد|لا توجد|ممنوع|ما عند|مافي\\w*)[^\\d]{0,24}?${phoneWord}`).test(t)) set("phones", false);
  else if (new RegExp(phoneWord).test(t)) set("phones", true);

  if (/خامل|تعبان|متعب|نعسان|طاقه منخفض|طاقه ضعيف|طاقتهم منخفض|هادئ|هاديين|فاتر|خجول|مللوا|ملل/.test(t)) set("energy", "calm");
  else if (/متحمس|طاقه عاليه|طاقه مرتفع|طاقتهم عاليه|نشيط/.test(t)) set("energy", "high");
  else if (/طاقه متوسط|متوسط|معتدل/.test(t)) set("energy", "medium");

  const hits = GOAL_WORDS.map(([g, re], i) => ({ g, i, at: t.search(re) })).filter((h) => h.at >= 0);
  if (hits.length) {
    // Subject matter (faith, Arabic) defines the content; otherwise the first wish mentioned leads.
    const subject = hits.find((h) => h.i < 2);
    set("goal", (subject ?? hits.sort((a, b) => a.at - b.at)[0]).g);
  }
  return { brief, found };
}

export function briefToQuery(b: SessionBrief, seed?: number): string {
  const p = new URLSearchParams({
    n: String(b.participants), t: String(b.minutes), g: b.goal, a: b.audience, e: b.energy, p: b.phones ? "1" : "0",
  });
  if (seed) p.set("s", String(seed));
  return p.toString();
}

export function briefFromQuery(q: URLSearchParams): SessionBrief {
  const goals = GOAL_WORDS.map(([g]) => g);
  const num = (k: string, min: number, max: number, d: number) => {
    const v = Number(q.get(k));
    return Number.isFinite(v) && v >= min ? Math.min(max, Math.round(v)) : d;
  };
  const one = <T extends string>(k: string, list: readonly T[], d: T) => (list.includes(q.get(k) as T) ? (q.get(k) as T) : d);
  return {
    participants: num("n", 2, 500, DEFAULT_BRIEF.participants),
    minutes: num("t", 3, 180, DEFAULT_BRIEF.minutes),
    goal: one("g", goals, DEFAULT_BRIEF.goal),
    audience: one("a", ["adults", "kids", "mixed"] as const, "adults"),
    energy: one("e", ["calm", "medium", "high"] as const, "medium"),
    phones: q.get("p") !== "0",
  };
}
