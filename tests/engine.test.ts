import { test } from "node:test";
import assert from "node:assert/strict";
import { allowed, fitSessionToTime, generateSession, GOALS, rescueOptions, SessionBrief, splitMinutes } from "@/lib/session-engine";
import { parseBrief } from "@/lib/brief";

test("plans respect audience, phones and time for every combination", () => {
  for (const goal of GOALS) for (const audience of ["adults", "kids", "mixed"] as const) for (const phones of [true, false])
    for (const minutes of [5, 12, 20, 30, 45, 90]) for (const seed of [1, 7]) {
      const b: SessionBrief = { participants: 20, minutes, goal: goal.id, audience, energy: "medium", phones };
      const s = generateSession(b, seed);
      const at = JSON.stringify({ ...b, seed });
      assert.equal(s.totalDuration, minutes, at);
      assert.equal(new Set(s.stages.map((x) => x.activity.slug)).size, s.stages.length, at);
      for (const st of s.stages) assert.ok(allowed(st.activity, b), `${at} ${st.activity.slug}`);
    }
});
test("the goal shapes the plan", () => {
  const plan = (goal: any) => generateSession({ participants: 20, minutes: 30, goal, audience: "adults", energy: "medium", phones: true }, 3).stages.map((s) => s.activity);
  assert.ok(plan("faith").filter((a) => a.faithContent || a.category === "ISLAMIC").length >= 2);
  assert.ok(plan("arabic").some((a) => a.languageContent || a.tags?.includes("arabic")));
  assert.ok(plan("icebreaker").every((a) => a.category !== "ISLAMIC"));
});
test("a new seed gives a different plan, the same seed the same plan", () => {
  const b: SessionBrief = { participants: 20, minutes: 30, goal: "cooperation", audience: "adults", energy: "medium", phones: true };
  const key = (n: number) => generateSession(b, n).stages.map((s) => s.activity.slug).join();
  assert.equal(key(4), key(4));
  assert.ok(new Set([1, 2, 3, 4, 5, 6].map(key)).size >= 4);
});
test("splitMinutes is exact", () => {
  assert.equal(splitMinutes(30, [5, 5, 8, 7, 4]).reduce((a, b) => a + b), 30);
  assert.deepEqual(splitMinutes(3, [1, 1, 1]), [1, 1, 1]);
});
test("time rescue fits what is left and protects the running stage and the closing", () => {
  const s = generateSession({ participants: 20, minutes: 30, goal: "cooperation", audience: "adults", energy: "medium", phones: true }, 2);
  const r = fitSessionToTime(s, 1, 6).session;
  assert.equal(r.stages.slice(1).reduce((a, x) => a + x.durationMinutes, 0), 6);
  assert.equal(r.stages[1].activity.slug, s.stages[1].activity.slug);
  assert.equal(r.stages.at(-1)!.stageType, "CLOSING");
  const last = fitSessionToTime(s, 1, 2).session;
  assert.equal(last.stages[1].activity.slug, s.stages[1].activity.slug);
});
test("rescue gives varied options and never needs phones when there are none", () => {
  const seen = new Set<string>();
  for (let seed = 1; seed < 12; seed++) {
    const o = rescueOptions({ audience: "adults", phones: false, participants: 20, exclude: ["charades"], seed });
    assert.equal(new Set(o.map((x) => x.activity.slug)).size, 3);
    for (const x of o) { assert.ok(!x.activity.requiresPhone && x.activity.slug !== "charades"); seen.add(x.activity.slug); }
  }
  assert.ok(seen.size > 4);
});
const cases: [string, Partial<SessionBrief>][] = [
  ["لدي 25 متطوعاً و15 دقيقة، أريد أن يتعارفوا ويتعاونوا. مستوى الطاقة متوسط ولا أريد استخدام الهواتف", { participants: 25, minutes: 15, goal: "icebreaker", energy: "medium", phones: false, audience: "adults" }],
  ["عندي ٣٠ طفل أعمارهم 7 سنوات ونصف ساعة نبي نشاط قرآن", { participants: 30, minutes: 30, audience: "kids", goal: "faith" }],
  ["ساعة ونصف مع فريق عمل من عشرين موظف، نحتاج نقاش", { participants: 20, minutes: 90, audience: "adults" }],
  ["المجموعة تعبانة بعد الغداء، 10 دقائق فقط", { minutes: 10, energy: "calm" }],
  ["جلسة عائلية 12 شخص ربع ساعة ضحك", { participants: 12, minutes: 15, audience: "mixed", goal: "laughter" }],
  ["خمسة عشر طالباً ومسابقة في اللغة العربية مدتها 20 دقيقة بالجوالات", { participants: 15, minutes: 20, goal: "arabic", phones: true }],
];
for (const [text, want] of cases) test(`brief: ${text}`, () => {
  const { brief } = parseBrief(text);
  for (const [k, v] of Object.entries(want)) assert.equal(brief[k as keyof SessionBrief], v, k);
});
test("an empty sentence claims nothing", () => assert.deepEqual(parseBrief("مرحبا").found, []));
