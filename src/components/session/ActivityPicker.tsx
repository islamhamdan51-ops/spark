"use client";
import { useMemo, useState } from "react";
import { Activity, SessionRhythmStage } from "@/types";
import { rankActivities, SessionBrief, STAGE_LABELS } from "@/lib/session-engine";
import { normalizeArabic } from "@/lib/brief";
import { Dialog } from "@/components/ui/Dialog";
import { minutesAr } from "@/components/ui/Text";

export function ActivityPicker({ open, onClose, onPick, brief, stage, minutes, exclude }: {
  open: boolean; onClose: () => void; onPick: (a: Activity) => void;
  brief: SessionBrief; stage: SessionRhythmStage; minutes: number; exclude: string[];
}) {
  const [q, setQ] = useState("");
  const key = exclude.join();
  const list = useMemo(() => {
    if (!open) return [];
    const ranked = rankActivities(brief, stage, minutes, new Set(key.split(",")));
    const needle = normalizeArabic(q);
    return needle ? ranked.filter((a) => normalizeArabic(`${a.titleAr} ${a.taglineAr} ${a.titleEn}`).includes(needle)) : ranked.slice(0, 14);
  }, [open, brief, stage, minutes, key, q]);
  return (
    <Dialog open={open} onClose={() => { setQ(""); onClose(); }} title={`اختر نشاطاً: ${STAGE_LABELS[stage]}`} wide>
      <input className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث بالاسم" aria-label="ابحث عن نشاط" />
      <p className="mt-3 text-sm text-muted">مرتبة حسب ملاءمتها لمجموعتك.</p>
      <ul className="mt-2 divide-y divide-line">
        {list.map((a) => (
          <li key={a.slug}>
            <button onClick={() => { setQ(""); onPick(a); }} className="w-full rounded-lg px-2 py-3.5 text-start hover:bg-mist">
              <span className="font-display font-bold">{a.titleAr}</span>
              <span className="mt-0.5 block text-sm text-muted">{minutesAr(a.duration)}، {a.requiresPhone ? "بالهواتف" : "بلا هواتف"}. {a.taglineAr}</span>
            </button>
          </li>
        ))}
        {!list.length && <li className="py-8 text-center text-muted">لا يوجد نشاط بهذا الاسم يناسب إعدادات مجموعتك.</li>}
      </ul>
    </Dialog>
  );
}
