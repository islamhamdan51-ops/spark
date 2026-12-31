"use client";
import { Play } from "lucide-react";
import { useStart } from "@/lib/use-start";
import { StartError } from "@/components/session/StartError";

export function StartButton({ slug }: { slug: string }) {
  const { start, busy, error, phonesOff } = useStart();
  return (
    <>
      <button className="btn-main min-h-14 px-8 text-lg" disabled={busy} onClick={() => start({ slug })}>
        <Play className="h-5 w-5 fill-current" /> {busy ? "نفتح الغرفة..." : "ابدأ النشاط"}
      </button>
      <StartError error={error} phonesOff={phonesOff} />
    </>
  );
}
