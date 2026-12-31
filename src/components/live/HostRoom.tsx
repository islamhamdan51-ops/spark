"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { Check, Copy, FileText, Hourglass, LifeBuoy, ListOrdered, Maximize2, Minimize2, Play, SkipForward, Volume2, VolumeX, WifiOff, X } from "lucide-react";
import { EnergyLevel, RoomState } from "@/types";
import { COUNTDOWN_MS, roomActivity, totalRounds, usesPhones } from "@/lib/room-logic";
import { serverNow, simulateRound, useHostRoom } from "@/lib/room-client";
import { resolveJoinUrl } from "@/lib/get-join-url";
import { buildReport, saveReport } from "@/lib/report";
import { STAGE_LABELS } from "@/lib/session-engine";
import { sounds } from "@/lib/sound";
import { useStart } from "@/lib/use-start";
import { QRCodeView } from "@/components/common/QRCodeView";
import { Mark } from "@/components/ui/Chrome";
import { Dialog } from "@/components/ui/Dialog";
import { minutesAr, RichText } from "@/components/ui/Text";
import { EnergyCurve } from "@/components/session/EnergyCurve";
import { RescueDialog } from "@/components/session/RescueDialog";
import { Countdown, Facilitate, joinedAr, Leaders, PlayingRound, RoundResults } from "./Round";
import { useElapsed } from "./use-clock";

const PULSE: [EnergyLevel, string][] = [["calm", "منخفضة"], ["medium", "متوسطة"], ["high", "عالية"]];

/** Minutes behind the plan (positive) at this moment, or null when there is no plan running. */
export function minutesLate(room: RoomState, now: number): number | null {
  if (!room.session || !room.startedAt || room.status === "LOBBY" || room.status === "SESSION_DONE") return null;
  const due = room.session.stages.slice(0, room.stageIndex + 1).reduce((a, s) => a + s.durationMinutes, 0);
  return Math.max(0, Math.floor((now - room.startedAt) / 60000 - due));
}

export function HostRoom({ code, embedded }: { code: string; embedded?: boolean }) {
  const { room, dispatch, online, error } = useHostRoom(code);
  const { start, busy } = useStart();
  const [joinUrl, setJoinUrl] = useState("");
  const [muted, setMuted] = useState(false);
  const [full, setFull] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dialog, setDialog] = useState<"plan" | "rescue" | "time" | "end" | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const status = room?.status;
  const seq = room?.roundSeq ?? 0;

  useEffect(() => {
    void resolveJoinUrl(code).then(setJoinUrl);
    setMuted(sounds.getMuted());
    const onFull = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFull);
    return () => document.removeEventListener("fullscreenchange", onFull);
  }, [code]);

  // Keep the projector awake during the session.
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } };
    const ask = () => { if (!document.hidden) nav.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {}); };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => { document.removeEventListener("visibilitychange", ask); lock?.release().catch(() => {}); };
  }, []);

  // The host screen drives the clock: countdown -> round -> results.
  const phase = room?.phaseStartedAt ?? 0;
  const timer = room?.roundTimer ?? 0;
  useEffect(() => {
    if (status === "COUNTDOWN") {
      sounds.playTick(false);
      const t = setTimeout(() => dispatch({ type: "launch", index: 0 }), Math.max(0, phase + COUNTDOWN_MS - serverNow()));
      return () => clearTimeout(t);
    }
    if (status === "PLAYING_ROUND") {
      const t = setTimeout(() => dispatch({ type: "results" }), Math.max(0, phase + timer * 1000 - serverNow()));
      return () => clearTimeout(t);
    }
  }, [status, phase, timer, seq, dispatch]);

  const everyone = Boolean(room && status === "PLAYING_ROUND" && room.players.length && room.answers.length >= room.players.length);
  useEffect(() => {
    if (!everyone) return;
    const t = setTimeout(() => dispatch({ type: "results" }), 900);
    return () => clearTimeout(t);
  }, [everyone, seq, dispatch]);

  const demo = room?.mode === "demo";
  useEffect(() => {
    if (demo && status === "PLAYING_ROUND") return simulateRound(code);
  }, [demo, status, seq, code]);

  useEffect(() => {
    if (status === "PLAYING_ROUND") sounds.playRoundStart();
    if (status === "ROUND_RESULTS") sounds.playSuccess();
    if (status === "SESSION_DONE") {
      sounds.playCelebration();
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) void confetti({ particleCount: 90, spread: 80, origin: { y: 0.7 }, colors: ["#0D5CA4", "#96D2F7", "#FFB020"] });
    }
  }, [status, seq]);

  const joined = room?.players.length ?? 0;
  const lastJoined = useRef(joined);
  useEffect(() => {
    if (joined > lastJoined.current) sounds.playJoin();
    lastJoined.current = joined;
  }, [joined]);

  const report = useMemo(() => (room?.status === "SESSION_DONE" ? buildReport(room, room.endedAt ?? serverNow()) : null), [room]);
  useEffect(() => { if (report && !demo) saveReport(report); }, [report, demo]);

  const next = useCallback(() => {
    if (!room) return;
    const more = room.session && room.stageIndex + 1 < room.session.stages.length;
    if (room.status === "LOBBY") dispatch({ type: "start" });
    else if (room.status === "PLAYING_ROUND") dispatch({ type: "results" });
    else if (room.status === "ROUND_RESULTS") dispatch({ type: "next" });
    else if (room.status === "FACILITATING") dispatch({ type: "finishActivity" });
    else if (room.status === "ACTIVITY_DONE") dispatch(more ? { type: "goStage", index: room.stageIndex + 1 } : { type: "end" });
  }, [room, dispatch]);

  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen?.().catch(() => {});
  }, []);
  const toggleSound = useCallback(() => setMuted(sounds.toggleMute()), []);

  useEffect(() => {
    if (embedded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || dialog) return;
      if ((e.target as HTMLElement).closest("button, a, input, textarea, select, dialog")) return;
      if (e.code === "Space" || e.code === "ArrowLeft") { e.preventDefault(); next(); }
      if (e.code === "KeyF") toggleFull();
      if (e.code === "KeyM") toggleSound();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, toggleFull, toggleSound, dialog, embedded]);

  const clock = useElapsed(room?.startedAt ?? 0, Boolean(room?.startedAt) && status !== "SESSION_DONE", 5000);
  if (error || !room) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-5 p-6 text-center">
        <Mark className="h-14 w-14" />
        <p className="max-w-md font-display text-xl font-bold" role={error ? "alert" : "status"}>{error ?? "نجهّز الغرفة..."}</p>
        {error && <Link href="/" className="btn-main">ابدأ جلسة جديدة</Link>}
      </div>
    );
  }

  const activity = roomActivity(room);
  const session = room.session;
  const phonesNeeded = session ? session.stages.some((s) => usesPhones(s.activity)) : usesPhones(activity);
  const nextStage = session?.stages[room.stageIndex + 1];
  const late = minutesLate(room, (room.startedAt ?? 0) + clock);
  const live = !["LOBBY", "SESSION_DONE"].includes(room.status);
  const lastRound = room.currentRoundIndex + 1 >= totalRounds(room);
  const label: Partial<Record<RoomState["status"], string>> = {
    LOBBY: session ? "ابدأ الجلسة" : "ابدأ النشاط",
    PLAYING_ROUND: "أظهر النتيجة",
    ROUND_RESULTS: lastRound ? "أنهِ النشاط" : "الجولة التالية",
    FACILITATING: "أنهينا النشاط",
    ACTIVITY_DONE: nextStage ? `التالي: ${nextStage.titleAr}` : session ? "اختم الجلسة" : "اعرض التقرير",
  };
  const latest = room.pulses[room.pulses.length - 1]?.level;

  return (
    <div ref={root} className={`flex flex-col bg-page ${embedded ? "h-full overflow-y-auto" : "min-h-dvh"} ${full ? "overflow-y-auto" : ""}`}>
      <header className="flex items-center gap-2 border-b border-line px-4 py-2 sm:gap-4 sm:px-6">
        <Link href="/" aria-label="الرئيسية" className="rounded-lg"><Mark className="h-8 w-8" /></Link>
        <p className="min-w-0 flex-1 truncate font-display font-bold">{session?.titleAr ?? activity.titleAr}</p>
        {!online && <span role="status" className="flex items-center gap-1.5 text-sm font-semibold text-bad"><WifiOff className="h-4 w-4" /> <span className="max-sm:sr-only">نحاول الاتصال مجدداً</span></span>}
        {phonesNeeded && !demo && live && <p className="whitespace-nowrap text-sm text-muted">الرمز <strong className="font-display text-lg tabular-nums tracking-wider text-ink">{code}</strong></p>}
        <button className="icon-btn" onClick={toggleSound} aria-label={muted ? "شغّل الصوت" : "اكتم الصوت"}>{muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}</button>
        {!embedded && <button className="icon-btn max-sm:hidden" onClick={toggleFull} aria-label="ملء الشاشة">{full ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}</button>}
      </header>

      {room.notice && live && <p role="status" className="bg-mist px-6 py-2.5 text-center">{room.notice}</p>}

      <main className={`mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-6 sm:px-8 ${embedded ? "" : "sm:py-10"}`}>
        {room.status === "LOBBY" && (
          <div className={`grid flex-1 items-center gap-10 ${phonesNeeded && !demo ? "lg:grid-cols-[auto_1fr] lg:gap-16" : ""}`}>
            {phonesNeeded && !demo && (
              <div className="flex flex-col items-center rounded-[28px] bg-mist p-6 text-center sm:p-9">
                {joinUrl && <QRCodeView text={joinUrl} size={300} />}
                <p className="mt-5 text-muted">أو افتح <span dir="ltr" className="font-semibold text-ink">{joinUrl.replace(/^https?:\/\//, "").replace(/\?.*$/, "")}</span> واكتب</p>
                <p className="mt-1 font-display text-6xl font-extrabold tabular-nums tracking-[.08em] sm:text-7xl">{code}</p>
                <button className="btn mt-3 text-action" onClick={() => navigator.clipboard?.writeText(joinUrl).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }, () => {})}>
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "نُسخ" : "انسخ رابط الدخول"}
                </button>
              </div>
            )}
            <div>
              <h1 className="text-4xl font-extrabold leading-snug sm:text-5xl sm:leading-snug">{session?.titleAr ?? activity.titleAr}</h1>
              {session ? <EnergyCurve stages={session.stages} className="mt-6" /> : <p className="mt-4 text-xl leading-relaxed text-muted"><RichText>{activity.instructions.overviewAr}</RichText></p>}
              {phonesNeeded && (
                <div className="mt-8">
                  <p className="font-display text-xl font-bold" aria-live="polite">{joinedAr(joined)}</p>
                  <ul className="mt-3 flex max-h-56 flex-wrap gap-2 overflow-y-auto">
                    {room.players.map((p) => (
                      <li key={p.id} className="flex animate-pop items-center gap-2 rounded-full bg-mist py-1.5 pe-1.5 ps-3.5 text-lg">
                        <span aria-hidden>{p.avatar}</span> {p.nickname}
                        <button className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-white hover:text-bad" onClick={() => dispatch({ type: "kick", playerId: p.id })} aria-label={`إخراج ${p.nickname}`}><X className="h-4 w-4" /></button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
        {room.status === "COUNTDOWN" && <Countdown startedAt={room.phaseStartedAt} compact={embedded} />}
        {room.status === "PLAYING_ROUND" && room.currentRound && <PlayingRound key={seq} room={room} />}
        {room.status === "ROUND_RESULTS" && room.currentRound && <RoundResults room={room} />}
        {room.status === "FACILITATING" && <Facilitate key={room.activitySlug} room={room} />}
        {room.status === "ACTIVITY_DONE" && (
          <div className="flex flex-1 flex-col justify-center gap-8">
            <h2 className="text-3xl font-extrabold leading-snug sm:text-5xl sm:leading-snug">{nextStage ? "أحسنتم. نغيّر الإيقاع." : "أحسنتم."}</h2>
            <Leaders players={room.players} limit={5} />
            {session && <EnergyCurve stages={session.stages} current={Math.min(session.stages.length - 1, room.stageIndex + 1)} />}
            {nextStage && (
              <div className="rounded-card bg-mist p-6">
                <p className="text-muted">{STAGE_LABELS[nextStage.stageType]}، {minutesAr(nextStage.durationMinutes)}</p>
                <p className="mt-1 font-display text-2xl font-bold">{nextStage.titleAr}</p>
                <p className="mt-3 text-lg leading-relaxed">{nextStage.facilitatorTipAr}</p>
              </div>
            )}
          </div>
        )}
        {room.status === "SESSION_DONE" && report && (
          <div className="flex flex-1 flex-col items-center justify-center gap-7 text-center">
            <h2 className="text-5xl font-extrabold sm:text-7xl">شكراً لكم</h2>
            <p className="text-xl text-muted">{minutesAr(report.actualDurationMinutes)}{report.participationPercent !== null ? `، ونسبة المشاركة ${report.participationPercent}%` : ""}</p>
            <Leaders players={room.players} limit={3} />
            <div className="flex flex-wrap justify-center gap-3">
              {demo ? <Link href="/" className="btn-main min-h-14 px-8 text-lg">صمّم جلستك أنت</Link> : (
                <>
                  <Link href={`/sessions/report/${encodeURIComponent(report.id)}`} className="btn-main min-h-14 px-8 text-lg"><FileText className="h-5 w-5" /> تقرير الجلسة</Link>
                  <button className="btn-line min-h-14 px-6" disabled={busy} onClick={() => start(session ? { session } : { slug: activity.slug })}>أعدها مع مجموعة أخرى</button>
                </>
              )}
            </div>
          </div>
        )}
      </main>

      {room.status !== "SESSION_DONE" && (
        <footer className="sticky bottom-0 z-10 border-t border-line bg-surface">
          {late !== null && late >= 2 && nextStage && (
            <button onClick={() => setDialog("time")} className="block w-full bg-ember px-4 py-2 text-center font-semibold text-night hover:underline">
              تأخرتم عن الخطة {minutesAr(late)}. اضغط لإعادة توزيع الوقت المتبقي.
            </button>
          )}
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-1 px-3 py-2.5 sm:gap-2 sm:px-8">
            {live && (
              <>
                <div className="me-2 hidden items-center gap-1 xl:flex" role="group" aria-label="طاقة المجموعة الآن">
                  <span className="text-sm text-muted">طاقتهم الآن:</span>
                  {PULSE.map(([l, text]) => <button key={l} aria-pressed={latest === l} onClick={() => dispatch({ type: "pulse", level: l })} className={`min-h-11 rounded-lg px-3 text-sm font-medium ${latest === l ? "bg-mist text-action" : "text-muted hover:bg-mist"}`}>{text}</button>)}
                </div>
                <button className="btn px-3 text-ink hover:bg-mist" onClick={() => setDialog("rescue")}><LifeBuoy className="h-5 w-5 text-action" /> أنقذني</button>
                <button className="btn px-3 text-ink hover:bg-mist" onClick={() => setDialog("time")}><Hourglass className="h-5 w-5 text-action" /> <span className="max-sm:sr-only">ضاق الوقت</span></button>
              </>
            )}
            {session && <button className="btn px-3 text-ink hover:bg-mist" onClick={() => setDialog("plan")}><ListOrdered className="h-5 w-5 text-action" /> <span className="max-sm:sr-only">الخطة</span></button>}
            {live && <button className="btn px-3 text-muted hover:bg-mist hover:text-bad" onClick={() => setDialog("end")}>إنهاء</button>}
            {label[room.status] && (
              <button className="btn-main ms-auto min-h-12 max-w-full px-6 text-lg max-sm:w-full" onClick={next} disabled={room.status === "LOBBY" && !demo && usesPhones(activity) && joined === 0}>
                {room.status === "PLAYING_ROUND" ? <SkipForward className="h-5 w-5 -scale-x-100" /> : <Play className="h-5 w-5 shrink-0 fill-current" />} <span className="truncate">{label[room.status]}</span>
              </button>
            )}
          </div>
        </footer>
      )}

      <RescueDialog open={dialog === "rescue"} onClose={() => setDialog(null)} audience={session?.audience ?? (activity.audience === "kids" ? "kids" : "adults")}
        phones={joined > 0} participants={session?.participantCount ?? (joined || 15)}
        exclude={[activity.slug, ...(session?.stages.map((s) => s.activity.slug) ?? []), ...room.extraActivities.map((e) => e.slug)]}
        onPick={(slug) => { setDialog(null); dispatch({ type: "detour", slug, rounds: 4 }); }} />
      <Dialog open={dialog === "time"} onClose={() => setDialog(null)} title="كم دقيقة بقيت معك؟">
        <p className="text-muted">{session ? "نعيد توزيع ما تبقى، ونحافظ على النشاط الحالي وعلى الختام." : "نضبط عدد الجولات ليكفيها الوقت."}</p>
        <div className="mt-5 grid grid-cols-3 gap-3">
          {[3, 5, 8, 10, 15, 20].map((m) => <button key={m} className="btn-soft min-h-16 text-xl font-bold tabular-nums" onClick={() => { dispatch({ type: "fitTime", minutes: m }); setDialog(null); }}>{m}</button>)}
        </div>
      </Dialog>
      <Dialog open={dialog === "plan"} onClose={() => setDialog(null)} title="خطة الجلسة" wide>
        {session && (
          <>
            <EnergyCurve stages={session.stages} current={room.stageIndex} labels={false} />
            <ol className="mt-4 divide-y divide-line">
              {session.stages.map((s, i) => (
                <li key={s.id} className="flex items-center gap-3 py-3">
                  <span className="w-12 font-display font-bold tabular-nums text-action">{s.durationMinutes} د</span>
                  <span className="min-w-0 flex-1"><span className="block font-semibold">{s.titleAr}</span><span className="text-sm text-muted">{room.completedStages.includes(i) ? "اكتمل" : i === room.stageIndex && live ? "الحالي" : STAGE_LABELS[s.stageType]}</span></span>
                  {live && i !== room.stageIndex && <button className="btn-soft" onClick={() => { dispatch({ type: "goStage", index: i }); setDialog(null); }}>انتقل</button>}
                </li>
              ))}
            </ol>
          </>
        )}
      </Dialog>
      <Dialog open={dialog === "end"} onClose={() => setDialog(null)} title="إنهاء الجلسة الآن؟">
        <p className="text-muted">ستُغلق الغرفة على كل المشاركين ويُحفظ التقرير على هذا الجهاز.</p>
        <div className="mt-6 flex gap-3"><button className="btn-main flex-1" onClick={() => { dispatch({ type: "end" }); setDialog(null); }}>أنهِ الجلسة</button><button className="btn-line flex-1" onClick={() => setDialog(null)}>تابع الجلسة</button></div>
      </Dialog>
    </div>
  );
}
