"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, Check, Link2, Minus, Play, Plus, Replace, Shuffle, Trash2 } from "lucide-react";
import { Page } from "@/components/ui/Chrome";
import { activitiesAr, minutesAr, playersAr } from "@/components/ui/Text";
import { ActivityPicker } from "@/components/session/ActivityPicker";
import { BriefControls } from "@/components/session/BriefControls";
import { EnergyCurve } from "@/components/session/EnergyCurve";
import { SESSION_TEMPLATES } from "@/data/session-templates";
import { briefFromQuery, briefToQuery } from "@/lib/brief";
import { generateSession, GOALS, makeStage, retime, SessionBrief, SessionGoal, STAGE_LABELS, stageTypeFor } from "@/lib/session-engine";
import { loadReports } from "@/lib/report";
import { useStart } from "@/lib/use-start";
import { StartError } from "@/components/session/StartError";
import { SessionReport, SessionStage, SparkSession } from "@/types";

function Builder() {
  const params = useSearchParams();
  const [brief, setBrief] = useState<SessionBrief>(() => briefFromQuery(params));
  const [seed, setSeed] = useState(() => Number(params.get("s")) || 1);
  const [session, setSession] = useState<SparkSession>(() => generateSession(briefFromQuery(params), Number(params.get("s")) || 1));
  const [edited, setEdited] = useState(false);
  const [picking, setPicking] = useState<number | "new" | null>(null);
  const [copied, setCopied] = useState(false);
  const [reports, setReports] = useState<SessionReport[]>([]);
  const { start, busy, error, phonesOff } = useStart();

  useEffect(() => setReports(loadReports()), []);

  const regenerate = (b: SessionBrief, s: number) => {
    setBrief(b);
    setSeed(s);
    setSession(generateSession(b, s));
    setEdited(false);
    window.history.replaceState(null, "", `/sessions?${briefToQuery(b, s)}`);
  };
  const edit = (stages: SessionStage[]) => {
    const t = retime(stages);
    setSession((s) => ({ ...s, stages: t.stages, totalDuration: t.total, requiresPhone: t.stages.some((x) => x.activity.requiresPhone) }));
    setEdited(true);
  };
  const { stages } = session;
  const swap = (i: number, j: number) => {
    const next = [...stages];
    [next[i], next[j]] = [next[j], next[i]];
    edit(next);
  };
  const pickStage = typeof picking === "number" ? stages[picking] : null;
  const slugs = useMemo(() => stages.map((s) => s.activity.slug), [stages]);

  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/sessions?${briefToQuery(brief, seed)}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <Page>
      <h1 className="text-3xl font-extrabold sm:text-4xl">صمّم جلستك</h1>
      <section className="mt-7 rounded-[28px] bg-mist p-5 sm:p-8" aria-label="وصف المجموعة">
        <BriefControls brief={brief} onChange={(b) => regenerate(b, seed)} />
      </section>

      <section className="mt-12" aria-labelledby="plan">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="plan" className="text-2xl font-bold">{session.titleAr}</h2>
            <p className="mt-1 text-muted">
              {activitiesAr(stages.length)} في {minutesAr(session.totalDuration)}
              {session.totalDuration > brief.minutes && edited ? `، أطول من وقتك بـ${minutesAr(session.totalDuration - brief.minutes)}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!edited && (
              <button onClick={share} className="btn-line">{copied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />} {copied ? "نُسخ الرابط" : "انسخ رابط الخطة"}</button>
            )}
            <button onClick={() => regenerate(brief, seed + 1)} className="btn-line"><Shuffle className="h-4 w-4" /> خطة أخرى</button>
          </div>
        </div>
        <EnergyCurve stages={stages} className="mt-6" />

        <ol className="mt-6 divide-y divide-line border-y border-line">
          {stages.map((s, i) => (
            <li key={s.id} className="flex flex-col gap-4 py-5 lg:flex-row lg:items-center">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted">الدقيقة {s.timeRange}، {STAGE_LABELS[s.stageType]}{s.activity.requiresPhone ? "" : "، بلا هواتف"}</p>
                <h3 className="mt-1 text-lg font-bold">{s.titleAr}</h3>
                <p className="mt-1 text-muted">{s.subtitleAr}</p>
              </div>
              <div className="flex items-center gap-1">
                <div className="flex items-center rounded-xl border border-line">
                  <button className="icon-btn" aria-label={`إنقاص وقت ${s.titleAr}`} disabled={s.durationMinutes <= 1} onClick={() => edit(stages.map((x, j) => (j === i ? { ...x, durationMinutes: x.durationMinutes - 1 } : x)))}><Minus className="h-4 w-4" /></button>
                  <span className="w-12 text-center font-display font-bold tabular-nums">{s.durationMinutes} د</span>
                  <button className="icon-btn" aria-label={`زيادة وقت ${s.titleAr}`} disabled={s.durationMinutes >= 60} onClick={() => edit(stages.map((x, j) => (j === i ? { ...x, durationMinutes: x.durationMinutes + 1 } : x)))}><Plus className="h-4 w-4" /></button>
                </div>
                <button className="icon-btn" aria-label={`استبدال ${s.titleAr}`} title="استبدال" onClick={() => setPicking(i)}><Replace className="h-4 w-4" /></button>
                <button className="icon-btn" aria-label={`تقديم ${s.titleAr}`} title="قبل السابق" disabled={i === 0} onClick={() => swap(i, i - 1)}><ArrowUp className="h-4 w-4" /></button>
                <button className="icon-btn" aria-label={`تأخير ${s.titleAr}`} title="بعد التالي" disabled={i === stages.length - 1} onClick={() => swap(i, i + 1)}><ArrowDown className="h-4 w-4" /></button>
                <button className="icon-btn hover:text-bad" aria-label={`حذف ${s.titleAr}`} title="حذف" disabled={stages.length === 1} onClick={() => edit(stages.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-wrap gap-3">
          <button className="btn-main min-h-14 px-8 text-lg" disabled={busy} onClick={() => start({ session })}><Play className="h-5 w-5 fill-current" /> {busy ? "نفتح الغرفة..." : "ابدأ الجلسة"}</button>
          <button className="btn-line min-h-14" disabled={stages.length >= 20} onClick={() => setPicking("new")}><Plus className="h-4 w-4" /> أضف نشاطاً</button>
        </div>
        <StartError error={brief.phones ? error : null} phonesOff={phonesOff} onPhoneFree={() => regenerate({ ...brief, phones: false }, seed)} />
      </section>

      <section className="mt-20" aria-labelledby="templates">
        <h2 id="templates" className="text-2xl font-bold">جلسات جاهزة</h2>
        <ul className="mt-5 grid gap-4 md:grid-cols-2">
          {SESSION_TEMPLATES.map((t) => (
            <li key={t.id} className="flex flex-col rounded-card border border-line p-5">
              <h3 className="text-lg font-bold">{t.titleAr}</h3>
              <p className="mt-1.5 flex-1 text-muted">{t.descriptionAr}</p>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-sm text-muted">{activitiesAr(t.stages.length)}، {minutesAr(t.totalDuration)}</span>
                <button className="btn-soft" onClick={() => {
                  setSession({ ...t, isTemplate: false });
                  setBrief({
                    participants: t.participantCount, minutes: t.totalDuration, audience: t.audience, energy: t.energy, phones: t.requiresPhone,
                    goal: GOALS.some((g) => g.id === t.goal) ? (t.goal as SessionGoal) : "cooperation",
                  });
                  setEdited(true);
                  document.getElementById("plan")?.scrollIntoView();
                }}>افتحها</button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {reports.length > 0 && (
        <section className="mt-20" aria-labelledby="history">
          <h2 id="history" className="text-2xl font-bold">جلساتك السابقة</h2>
          <p className="mt-1 text-muted">محفوظة على هذا الجهاز فقط.</p>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {reports.map((r) => (
              <li key={r.id}>
                <Link href={`/sessions/report/${encodeURIComponent(r.id)}`} className="flex flex-wrap items-baseline justify-between gap-2 px-2 py-4 hover:bg-mist">
                  <span className="font-display font-bold">{r.sessionTitleAr}</span>
                  <span className="text-sm text-muted">
                    {new Date(r.createdAt).toLocaleDateString("ar", { day: "numeric", month: "long" })}، {minutesAr(r.actualDurationMinutes)}{r.participantCount ? `، ${playersAr(r.participantCount)}` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ActivityPicker
        open={picking !== null} onClose={() => setPicking(null)} brief={brief} exclude={slugs}
        stage={pickStage?.stageType ?? "ENERGY"} minutes={pickStage?.durationMinutes ?? 5}
        onPick={(a) => {
          if (typeof picking === "number") edit(stages.map((s, i) => (i === picking ? makeStage(a, s.stageType, s.durationMinutes, i + 1, brief) : s)));
          else {
            // A new activity goes before the closing, not after it.
            const at = stages[stages.length - 1]?.stageType === "CLOSING" ? stages.length - 1 : stages.length;
            const stage = makeStage(a, stageTypeFor(a), Math.min(10, a.duration), at + 1, brief);
            edit([...stages.slice(0, at), stage, ...stages.slice(at)]);
          }
          setPicking(null);
        }}
      />
    </Page>
  );
}

export default function SessionsPage() {
  return <Suspense><Builder /></Suspense>;
}
