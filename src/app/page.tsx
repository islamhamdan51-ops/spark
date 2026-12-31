"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, LifeBuoy, Play, Shuffle, SlidersHorizontal } from "lucide-react";
import { Page } from "@/components/ui/Chrome";
import { minutesAr, peopleAr } from "@/components/ui/Text";
import { BriefControls } from "@/components/session/BriefControls";
import { EnergyCurve } from "@/components/session/EnergyCurve";
import { RescueDialog } from "@/components/session/RescueDialog";
import { briefToQuery, parseBrief } from "@/lib/brief";
import { DEFAULT_BRIEF, generateSession, GOALS, SessionBrief, STAGE_LABELS } from "@/lib/session-engine";
import { useStart } from "@/lib/use-start";
import { StartError } from "@/components/session/StartError";

const EXAMPLES = [
  "25 متطوعاً، 15 دقيقة، أريد أن يتعارفوا بدون هواتف",
  "طاقة الموظفين منخفضة بعد الغداء ومعي 10 دقائق",
  "20 طفلاً أعمارهم 8 سنوات، نصف ساعة مع القرآن والقيم",
];

const DOORS = [
  { href: "/activities?theme=faith", title: "قرآن وسيرة وقيم", text: "آيات مطابقة للمصحف، ومعلومات بمصادرها." },
  { href: "/activities?theme=arabic", title: "لغة الضاد", text: "أمثال وجموع ومفردات بروح التحدي." },
  { href: "/activities?phones=no", title: "بلا هواتف", text: "جهازك وحده يكفي. الباقي حركة وكلام." },
  { href: "/kids", title: "الأطفال", text: "أنشطة من 4 إلى 12 سنة، بلا بيانات شخصية." },
];

export default function HomePage() {
  const [text, setText] = useState("");
  const [brief, setBrief] = useState<SessionBrief>(DEFAULT_BRIEF);
  const [seed, setSeed] = useState(1);
  const [tuning, setTuning] = useState(false);
  const [rescue, setRescue] = useState(false);
  const { start, busy, error, phonesOff } = useStart();
  const session = useMemo(() => generateSession(brief, seed), [brief, seed]);

  const write = (value: string) => {
    setText(value);
    setBrief(parseBrief(value).brief);
  };
  const goal = GOALS.find((g) => g.id === brief.goal)!;

  return (
    <Page>
      <section className="max-w-3xl">
        <h1 className="text-4xl font-extrabold leading-[1.3] sm:text-6xl sm:leading-[1.25]">
          عندك مجموعة؟
          <br />
          <span className="text-action">عندك شرارة.</span>
        </h1>
        <label htmlFor="brief" className="mt-6 block text-lg leading-relaxed text-muted">
          صف من أمامك وكم معك من الوقت، وتخرج لك جلسة جاهزة للتشغيل.
        </label>
        <textarea
          id="brief"
          value={text}
          onChange={(e) => write(e.target.value)}
          rows={2}
          maxLength={300}
          placeholder="لدي 25 متطوعاً و15 دقيقة، أريد أن يتعارفوا..."
          className="mt-4 w-full resize-none rounded-card border-2 border-sky bg-surface p-5 text-lg leading-relaxed placeholder:text-muted/70 focus:border-action"
        />
        <div className="mt-3 flex flex-wrap gap-2" aria-label="أمثلة">
          {EXAMPLES.map((x) => (
            <button key={x} onClick={() => write(x)} className="chip h-auto whitespace-normal py-2 text-start">{x}</button>
          ))}
        </div>
      </section>

      <section aria-labelledby="plan" className="mt-10 rounded-[28px] bg-mist p-5 sm:p-9">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div aria-live="polite">
            <h2 id="plan" className="text-2xl font-bold sm:text-3xl">{session.titleAr}، {minutesAr(session.totalDuration)}</h2>
            <p className="mt-2 text-muted">
              {peopleAr(brief.participants)} {brief.audience === "kids" ? "من الأطفال" : brief.audience === "mixed" ? "من أعمار مختلطة" : "من الكبار والشباب"}،
              الهدف أن {goal.labelAr}، {brief.phones ? "بهواتفهم" : "بلا هواتف"}.
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setTuning((v) => !v)} aria-expanded={tuning} className="btn-line"><SlidersHorizontal className="h-4 w-4" /> اضبط</button>
            <button onClick={() => setSeed((s) => s + 1)} className="btn-line"><Shuffle className="h-4 w-4" /> خطة أخرى</button>
          </div>
        </div>

        {tuning && <div className="mt-6 animate-rise rounded-card bg-surface p-5 sm:p-7"><BriefControls brief={brief} onChange={setBrief} /></div>}

        <EnergyCurve stages={session.stages} className="mt-8" labels={false} />

        <ol className="mt-4 divide-y divide-line">
          {session.stages.map((s) => (
            <li key={s.id} className="grid grid-cols-[3.5rem_1fr] items-baseline gap-x-3 gap-y-1 py-4 sm:grid-cols-[4rem_8rem_1fr_auto]">
              <span className="font-display text-lg font-bold tabular-nums text-action">{s.durationMinutes}<span className="font-sans text-sm font-medium"> د</span></span>
              <span className="text-sm text-muted max-sm:order-last max-sm:col-start-2">{STAGE_LABELS[s.stageType]}</span>
              <Link href={`/activity/${s.activity.slug}`} className="font-display text-lg font-bold underline-offset-4 hover:underline">{s.titleAr}</Link>
              <span className="text-sm text-muted max-sm:hidden">{s.whyAr}</span>
            </li>
          ))}
        </ol>

        <div className="mt-6 flex flex-wrap gap-3">
          <button className="btn-main min-h-14 px-8 text-lg" disabled={busy} onClick={() => start({ session })}>
            <Play className="h-5 w-5 fill-current" /> {busy ? "نفتح الغرفة..." : "ابدأ الجلسة"}
          </button>
          <Link href={`/sessions?${briefToQuery(brief, seed)}`} className="btn-line min-h-14 px-6">عدّل المراحل</Link>
          <Link href="/demo" className="btn min-h-14 px-4 text-action hover:underline">شاهدها مع مجموعة افتراضية</Link>
        </div>
        <StartError error={brief.phones ? error : null} phonesOff={phonesOff} onPhoneFree={() => setBrief({ ...brief, phones: false })} />
      </section>

      <section className="mt-14 flex flex-col items-start justify-between gap-5 rounded-[28px] bg-night p-7 text-white sm:flex-row sm:items-center sm:p-9">
        <div>
          <h2 className="text-2xl font-bold">الجلسة بدأت وفقدت طاقتها؟</h2>
          <p className="mt-2 text-sky">نشاط واحد سريع، الآن، بلا تحضير.</p>
        </div>
        <button onClick={() => setRescue(true)} className="btn min-h-14 bg-ember px-7 text-lg text-night hover:bg-white">
          <LifeBuoy className="h-5 w-5" /> أنقذني
        </button>
      </section>

      <section className="mt-16" aria-labelledby="doors">
        <h2 id="doors" className="text-2xl font-bold">أو ادخل من باب تعرفه</h2>
        <ul className="mt-5 grid gap-x-10 sm:grid-cols-2">
          {DOORS.map((d) => (
            <li key={d.href}>
              <Link href={d.href} className="group flex items-center justify-between gap-4 border-t border-line py-5">
                <span>
                  <span className="block font-display text-lg font-bold group-hover:text-action">{d.title}</span>
                  <span className="mt-1 block text-muted">{d.text}</span>
                </span>
                <ArrowLeft className="h-5 w-5 shrink-0 text-sky-deep transition-transform group-hover:-translate-x-1" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <RescueDialog open={rescue} onClose={() => setRescue(false)} busy={busy} onPick={(slug) => start({ slug })}
        audience={brief.audience} phones={brief.phones} participants={brief.participants} exclude={[]} />
    </Page>
  );
}
