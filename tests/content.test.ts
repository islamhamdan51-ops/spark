import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ACTIVITIES, getActivityBySlug } from "@/data/activities";
import { RETIRED_SLUGS } from "@/data/enrichment";
import { SESSION_TEMPLATES } from "@/data/session-templates";

test("every scored round has a valid answer and distinct options", () => {
  for (const a of ACTIVITIES) for (const r of a.rounds ?? []) {
    if (r.optionsAr) assert.equal(new Set(r.optionsAr).size, r.optionsAr.length, `${a.slug} ${r.id}`);
    if (r.correctAnswer !== undefined) assert.ok(Number.isInteger(r.correctAnswer) && r.optionsAr?.[r.correctAnswer as number], `${a.slug} ${r.id}`);
  }
});
test("slugs, titles and round ids are unique", () => {
  for (const pick of [(a: any) => a.slug, (a: any) => a.titleAr]) assert.equal(new Set(ACTIVITIES.map(pick)).size, ACTIVITIES.length);
  const ids = ACTIVITIES.flatMap((a) => (a.rounds ?? []).map((r) => r.id));
  assert.equal(new Set(ids).size, ids.length);
});
test("retired slugs resolve, unknown slugs do not", () => {
  for (const [old, now] of Object.entries(RETIRED_SLUGS)) assert.equal(getActivityBySlug(old)?.slug, now);
  assert.equal(getActivityBySlug("no-such-activity"), undefined);
});
test("no question gives its own answer away", () => {
  for (const a of ACTIVITIES) for (const r of a.rounds ?? []) {
    if (r.correctAnswer === undefined || a.audience === "kids") continue;
    const right = r.optionsAr![r.correctAnswer as number].replace(/^سورة /, "");
    if (right.length > 4 && r.subtitleAr) assert.ok(!r.subtitleAr.includes(right), `${a.slug}: ${r.subtitleAr}`);
  }
});
test("templates are timed correctly", () => {
  for (const t of SESSION_TEMPLATES) assert.equal(t.stages.reduce((s, x) => s + x.durationMinutes, 0), t.totalDuration);
});
test("every Quran quotation matches the reference mushaf", () => {
  const norm = (s: string) => s.replace(/[^\u0621-\u064A]/g, "").replace(/[أإآٱاىيئؤوء]/g, "").replace(/ة/g, "ه");
  const strip = (s: string) => norm(s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, ""));
  const mushaf = strip(fs.readFileSync("tests/fixtures/quran.txt", "utf8"));
  let n = 0;
  for (const f of fs.readdirSync("src/data", { recursive: true }) as string[]) {
    if (!f.endsWith(".ts")) continue;
    for (const m of fs.readFileSync(`src/data/${f}`, "utf8").matchAll(/﴿([^﴾]+)﴾/g))
      for (const part of m[1].split(/\.{2,}|…|\*/)) {
        const k = strip(part);
        if (k.length < 3) continue;
        n++;
        assert.ok(mushaf.includes(k), `${f}: ${m[1]}`);
      }
  }
  assert.ok(n > 40);
});
