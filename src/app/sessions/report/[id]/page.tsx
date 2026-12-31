"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Copy, Printer } from "lucide-react";
import { Page } from "@/components/ui/Chrome";
import { minutesAr, playersAr, pointsAr } from "@/components/ui/Text";
import { loadReports, saveReport } from "@/lib/report";
import { STAGE_LABELS } from "@/lib/session-engine";
import { SessionReport } from "@/types";

const LEVELS = { calm: "منخفضة", medium: "متوسطة", high: "عالية" } as const;

function asText(r: SessionReport): string {
  return [
    `تقرير: ${r.sessionTitleAr}`,
    new Date(r.createdAt).toLocaleDateString("ar", { dateStyle: "long" }),
    `المدة: ${minutesAr(r.actualDurationMinutes)}${r.plannedDurationMinutes ? ` (المخطط ${minutesAr(r.plannedDurationMinutes)})` : ""}`,
    r.participantCount ? `المشاركون: ${r.participantCount}` : "",
    r.participationPercent !== null ? `نسبة المشاركة: ${r.participationPercent}%` : "",
    r.accuracyPercent !== null ? `الإجابات الصحيحة: ${r.accuracyPercent}%` : "",
    "",
    ...r.activities.map((a) => `- ${a.titleAr}${a.done ? "" : " (لم يُنفّذ)"}${a.percent !== null ? `: مشاركة ${a.percent}%` : ""}`),
    r.facilitatorNotes ? `\nملاحظات: ${r.facilitatorNotes}` : "",
  ].filter((l, i, all) => l || all[i - 1]).join("\n");
}

export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const [report, setReport] = useState<SessionReport | null | undefined>(undefined);
  const [copied, setCopied] = useState(false);
  useEffect(() => setReport(loadReports().find((r) => r.id === decodeURIComponent(id)) ?? null), [id]);
  if (report === undefined) return null;
  if (!report) {
    return (
      <Page>
        <h1 className="text-3xl font-extrabold">لا يوجد هذا التقرير على هذا الجهاز</h1>
        <p className="mt-3 text-lg text-muted">تُحفظ التقارير على الجهاز الذي أدار الجلسة.</p>
        <Link href="/sessions" className="btn-main mt-6">صمّم جلسة</Link>
      </Page>
    );
  }
  const facts: [string, string, string?][] = [
    ["المدة الفعلية", minutesAr(report.actualDurationMinutes), report.plannedDurationMinutes ? `المخطط ${minutesAr(report.plannedDurationMinutes)}` : undefined],
    ["الحضور", report.participantCount ? playersAr(report.participantCount) : "لم يُقَس", report.participantCount ? undefined : "جلسة بلا هواتف"],
    ["المشاركة", report.participationPercent === null ? "لم تُقَس" : `${report.participationPercent}%`, "من أجابوا في كل جولة"],
    ["المراحل", `${report.completedStagesCount} من ${report.totalStagesCount}`],
  ];
  if (report.accuracyPercent !== null) facts.push(["إجابات صحيحة", `${report.accuracyPercent}%`]);
  return (
    <Page>
      <article className="mx-auto max-w-3xl">
        <p className="text-muted">{new Date(report.createdAt).toLocaleDateString("ar", { dateStyle: "full" })}</p>
        <h1 className="mt-2 text-3xl font-extrabold sm:text-5xl">{report.sessionTitleAr}</h1>
        <div className="no-print mt-5 flex gap-2">
          <button className="btn-soft" onClick={() => navigator.clipboard?.writeText(asText(report)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }, () => {})}><Copy className="h-4 w-4" /> {copied ? "نُسخ" : "انسخ كنص"}</button>
          <button className="btn-line" onClick={() => window.print()}><Printer className="h-4 w-4" /> اطبع أو احفظ PDF</button>
        </div>
        <dl className="mt-9 grid grid-cols-2 gap-x-6 gap-y-7 border-y border-line py-7 sm:grid-cols-3">
          {facts.map(([k, v, note]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="mt-1 font-display text-2xl font-bold">{v}</dd>{note && <dd className="mt-0.5 text-sm text-muted">{note}</dd>}</div>)}
        </dl>
        {report.topActivity && <p className="mt-7 text-lg leading-relaxed">أعلى مشاركة كانت في <strong>{report.topActivity.titleAr}</strong> بنسبة {report.topActivity.percent}%.</p>}
        <h2 className="mt-10 text-2xl font-bold">ما الذي حدث</h2>
        <ol className="mt-3 divide-y divide-line">
          {report.activities.map((a, i) => (
            <li key={i} className={`py-4 ${a.done ? "" : "opacity-60"}`}>
              <div className="flex items-baseline justify-between gap-4">
                <p className="font-semibold">{a.titleAr}{a.stageType && <span className="ms-2 text-sm font-normal text-muted">{STAGE_LABELS[a.stageType]}</span>}</p>
                <p className="shrink-0 text-sm text-muted">{!a.done ? "لم يُنفّذ" : a.percent === null ? "وجهاً لوجه" : `شارك ${a.percent}%`}</p>
              </div>
              {a.percent !== null && <div className="mt-2 h-2 rounded-full bg-mist"><div className="h-full rounded-full bg-sky-deep" style={{ width: `${a.percent}%` }} /></div>}
            </li>
          ))}
        </ol>
        {report.pulseHistory.length > 0 && (
          <><h2 className="mt-10 text-2xl font-bold">نبض المجموعة</h2>
            <ul className="mt-3 space-y-2">{report.pulseHistory.map((p, i) => <li key={i}><span className="tabular-nums text-muted">{new Date(p.timestamp).toLocaleTimeString("ar", { hour: "numeric", minute: "2-digit" })}</span> طاقة {LEVELS[p.level]} أثناء {p.stageTitleAr}</li>)}</ul></>
        )}
        {report.leaders.length > 0 && (
          <><h2 className="mt-10 text-2xl font-bold">الصدارة</h2>
            <ol className="mt-3 space-y-2 text-lg">{report.leaders.map((l, i) => <li key={i}><span className="font-display font-bold text-action">{i + 1}</span> {l.avatar} {l.nickname} <span className="text-muted">{pointsAr(l.score)}</span></li>)}</ol></>
        )}
        <h2 className="mt-10 text-2xl font-bold"><label htmlFor="notes">ملاحظاتك</label></h2>
        <textarea id="notes" rows={4} defaultValue={report.facilitatorNotes} placeholder="ما الذي نجح؟ ما الذي ستغيّره المرة القادمة؟" className="field mt-3 py-3 leading-relaxed"
          onChange={(e) => { const r = { ...report, facilitatorNotes: e.target.value }; setReport(r); saveReport(r); }} />
        <p className="mt-2 text-sm text-muted">تُحفظ تلقائياً على هذا الجهاز.</p>
      </article>
    </Page>
  );
}
