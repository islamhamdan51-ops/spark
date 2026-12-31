"use client";
import { useMemo, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Page } from "@/components/ui/Chrome";
import { ActivityList } from "@/components/session/ActivityList";
import { ACTIVITIES } from "@/data/activities";
import { KidsAgeGroup } from "@/types";

const AGES: [KidsAgeGroup, string][] = [["all", "كل الأعمار"], ["4-6", "4–6 سنوات"], ["7-9", "7–9 سنوات"], ["10-12", "10–12 سنة"]];

export default function KidsPage() {
  const [age, setAge] = useState<KidsAgeGroup>("all");
  const items = useMemo(() => ACTIVITIES.filter((a) =>
    a.audience === "kids" && (age === "all" || !a.kidsAgeGroup || a.kidsAgeGroup === "all" || a.kidsAgeGroup === age)), [age]);
  return (
    <Page>
      <h1 className="text-3xl font-extrabold sm:text-4xl">شرارة الأطفال</h1>
      <p className="mt-3 max-w-2xl text-lg leading-relaxed text-muted">تحركوا، قلّدوا، خمّنوا، واحكوا. يديرها معلم أو ولي أمر من جهاز واحد.</p>
      <p className="mt-4 flex items-start gap-2 text-ink"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-good" /> لا نطلب اسماً حقيقياً ولا حساباً، ولا توجد محادثة بين المشاركين.</p>
      <div className="my-7 flex flex-wrap gap-2" role="group" aria-label="العمر">
        {AGES.map(([id, label]) => <button key={id} aria-pressed={age === id} onClick={() => setAge(id)} className={`chip min-h-12 px-5 text-base ${age === id ? "chip-on" : ""}`}>{label}</button>)}
      </div>
      <ActivityList items={items} />
    </Page>
  );
}
