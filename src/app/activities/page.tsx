"use client";
import { Suspense, useDeferredValue, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Page } from "@/components/ui/Chrome";
import { activitiesAr } from "@/components/ui/Text";
import { ActivityList } from "@/components/session/ActivityList";
import { ACTIVITIES } from "@/data/activities";
import { normalizeArabic } from "@/lib/brief";
import { isArabic } from "@/lib/session-engine";
import { Activity } from "@/types";

const isFaith = (a: Activity) => Boolean(a.faithContent) || a.category === "ISLAMIC" || a.goal === "faith";
const THEMES: [string, string, (a: Activity) => boolean][] = [
  ["all", "كل الأنشطة", () => true],
  ["meet", "تعارف", (a) => ["icebreaker", "silence_breaker"].includes(a.goal) || a.category === "ICEBREAKER"],
  ["energy", "طاقة وحركة", (a) => a.requiresMovement || a.goal === "energizer"],
  ["team", "عمل جماعي", (a) => a.category === "TEAM" || a.goal === "cooperation"],
  ["quiz", "تحديات ومعرفة", (a) => Boolean(a.rounds?.some((r) => r.correctAnswer !== undefined))],
  ["talk", "حوار", (a) => a.category === "DISCUSSION" || a.goal === "discussion"],
  ["create", "إبداع", (a) => a.category === "CREATIVE" || a.goal === "creativity"],
  ["faith", "قرآن وقيم", isFaith],
  ["arabic", "لغة عربية", isArabic],
  ["close", "ختام", (a) => a.category === "REFLECTION" || a.goal === "reflection"],
];

function Library() {
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [theme, setTheme] = useState(params.get("theme") ?? "all");
  const [phones, setPhones] = useState<"any" | "yes" | "no">(params.get("phones") === "no" ? "no" : "any");
  const [max, setMax] = useState(0);
  const needle = useDeferredValue(normalizeArabic(q));
  const items = useMemo(() => {
    const test = THEMES.find(([id]) => id === theme)?.[2] ?? (() => true);
    return ACTIVITIES.filter((a) =>
      test(a) && (phones === "any" || a.requiresPhone === (phones === "yes")) && (!max || a.duration <= max) &&
      (!needle || normalizeArabic(`${a.titleAr} ${a.titleEn} ${a.taglineAr} ${a.descriptionAr}`).includes(needle))
    );
  }, [theme, phones, max, needle]);

  return (
    <Page>
      <h1 className="text-3xl font-extrabold sm:text-4xl">مكتبة الأنشطة</h1>
      <div className="relative mt-6 max-w-xl">
        <Search className="pointer-events-none absolute start-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث: تمثيل، قرآن، فريق..." aria-label="ابحث في الأنشطة" className="field h-14 ps-12 text-lg" />
      </div>
      <div className="-mx-5 mt-5 flex gap-2 overflow-x-auto px-5 pb-2 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="الموضوع">
        {THEMES.map(([id, label]) => <button key={id} aria-pressed={theme === id} onClick={() => setTheme(id)} className={`chip ${theme === id ? "chip-on" : ""}`}>{label}</button>)}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted" role="status">{items.length ? activitiesAr(items.length) : "لا نتائج"}</p>
        <div className="flex gap-2">
          <select aria-label="الهواتف" value={phones} onChange={(e) => setPhones(e.target.value as typeof phones)} className="field w-auto text-sm">
            <option value="any">بهواتف أو بدونها</option><option value="no">بلا هواتف</option><option value="yes">بالهواتف</option>
          </select>
          <select aria-label="المدة" value={max} onChange={(e) => setMax(Number(e.target.value))} className="field w-auto text-sm">
            <option value={0}>أي مدة</option><option value={5}>حتى 5 دقائق</option><option value={10}>حتى 10 دقائق</option>
          </select>
        </div>
      </div>
      <div className="mt-6">
        {items.length ? <ActivityList items={items} /> : (
          <div className="rounded-card bg-mist p-10 text-center">
            <p className="font-display text-lg font-bold">لا يوجد نشاط بهذه المواصفات</p>
            <button className="btn-soft mt-4 bg-surface" onClick={() => { setQ(""); setTheme("all"); setPhones("any"); setMax(0); }}>امسح التصفية</button>
          </div>
        )}
      </div>
    </Page>
  );
}

export default function ActivitiesPage() {
  return <Suspense><Library /></Suspense>;
}
