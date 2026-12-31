"use client";
import { useEffect, useState } from "react";
import { HostRoom } from "@/components/live/HostRoom";
import { PlayRoom } from "@/components/live/PlayRoom";
import { getActivityBySlug } from "@/data/activities";
import { createDemo } from "@/lib/room-client";
import { DEFAULT_BRIEF, generateSession, makeStage, retime } from "@/lib/session-engine";
import { SparkSession } from "@/types";

const ME = "demo-you";
function demoSession(): SparkSession {
  const brief = { ...DEFAULT_BRIEF, participants: 10, minutes: 10 };
  const { stages, total } = retime([
    makeStage(getActivityBySlug("this-or-that")!, "ICEBREAKER", 2, 1, brief),
    makeStage(getActivityBySlug("quick-quiz")!, "LEARNING", 2, 2, brief),
    makeStage(getActivityBySlug("closing-one-word")!, "CLOSING", 1, 3, brief),
  ]);
  return { ...generateSession(brief), titleAr: "جلسة تجريبية", stages, totalDuration: total };
}

export default function DemoPage() {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => setCode(createDemo(demoSession(), { id: ME, nickname: "أنت", avatar: "🙂" })), []);
  if (!code) return null;
  return (
    <div className="flex min-h-dvh flex-col gap-4 bg-mist p-3 lg:h-dvh lg:flex-row lg:gap-6 lg:p-6">
      <section className="flex min-h-[85dvh] flex-1 flex-col lg:min-h-0" aria-label="شاشة الميسّر">
        <h1 className="mb-2 px-1 text-base font-bold text-muted">شاشة العرض، ومجموعة افتراضية من تسعة أشخاص</h1>
        <div className="min-h-0 flex-1 overflow-hidden rounded-card border border-line bg-page"><HostRoom code={code} embedded /></div>
      </section>
      <section className="flex flex-col lg:w-[340px]" aria-label="هاتفك">
        <h2 className="mb-2 px-1 text-base font-bold text-muted">هاتفك: شارك معهم</h2>
        <div className="h-[620px] overflow-hidden rounded-[32px] border-[8px] border-night bg-page lg:h-auto lg:max-h-[700px] lg:flex-1"><PlayRoom code={code} playerId={ME} embedded /></div>
      </section>
    </div>
  );
}
