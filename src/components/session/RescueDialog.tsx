"use client";
import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { AudienceType } from "@/types";
import { rescueOptions } from "@/lib/session-engine";
import { Dialog } from "@/components/ui/Dialog";
import { minutesAr } from "@/components/ui/Text";

export function RescueDialog({ open, onClose, onPick, audience, phones, participants, exclude, busy }: {
  open: boolean; onClose: () => void; onPick: (slug: string) => void;
  audience: AudienceType; phones: boolean; participants: number; exclude: string[]; busy?: boolean;
}) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e6));
  const key = exclude.join();
  const options = useMemo(
    () => (open ? rescueOptions({ audience, phones, participants, exclude: key.split(","), seed }) : []),
    [open, audience, phones, participants, key, seed]
  );
  return (
    <Dialog open={open} onClose={onClose} title="أنقذ الجلسة">
      <p className="text-muted">ثلاث طرق مختلفة لتغيير حالة القاعة الآن، كلها بلا تحضير.</p>
      <ul className="mt-5 divide-y divide-line border-y border-line">
        {options.map(({ activity, whyAr }) => (
          <li key={activity.slug} className="flex items-center gap-4 py-4">
            <div className="min-w-0 flex-1">
              <p className="font-display font-bold">{activity.titleAr}</p>
              <p className="mt-1 text-sm text-muted">{whyAr} {minutesAr(activity.duration)}.</p>
            </div>
            <button className="btn-main" disabled={busy} onClick={() => onPick(activity.slug)}>ابدأ</button>
          </li>
        ))}
      </ul>
      <button className="btn-soft mt-5 w-full" onClick={() => setSeed((s) => s + 1)}>
        <RefreshCw className="h-4 w-4" /> اقترح غيرها
      </button>
    </Dialog>
  );
}
