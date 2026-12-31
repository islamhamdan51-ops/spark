"use client";
import Link from "next/link";
import { Play } from "lucide-react";
import { Activity } from "@/types";
import { minutesAr, RichText } from "@/components/ui/Text";
import { useStart } from "@/lib/use-start";
import { StartError } from "@/components/session/StartError";

export function ActivityList({ items }: { items: Activity[] }) {
  const { start, busy, error, phonesOff } = useStart();
  return (
    <>
      <StartError error={error} phonesOff={phonesOff} />
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((a) => (
          <li key={a.slug} className="flex flex-col rounded-card border border-line p-5 transition-colors hover:border-sky-deep">
            <h3 className="text-lg font-bold leading-snug"><Link href={`/activity/${a.slug}`} className="hover:text-action">{a.titleAr}</Link></h3>
            <p className="mt-2 flex-1 text-[15px] leading-relaxed text-muted"><RichText>{a.taglineAr}</RichText></p>
            <div className="mt-5 flex items-center justify-between gap-3">
              <span className="text-sm text-muted">
                {minutesAr(a.duration)}، {a.minPlayers}–{a.maxPlayers} شخصاً
                <span className="block">{a.requiresPhone ? "بالهواتف" : "بلا هواتف"}{a.requiresMaterials ? "، يحتاج أدوات" : ""}</span>
              </span>
              <button className="btn-soft" disabled={busy} onClick={() => start({ slug: a.slug })} aria-label={`ابدأ ${a.titleAr}`}><Play className="h-4 w-4 fill-current" /> ابدأ</button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
