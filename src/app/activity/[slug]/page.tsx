import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ACTIVITIES, getActivityBySlug } from "@/data/activities";
import { Page } from "@/components/ui/Chrome";
import { minutesAr, RichText, roundsAr } from "@/components/ui/Text";
import { StartButton } from "@/components/session/StartButton";
import { usesPhones } from "@/lib/room-logic";

type Props = { params: { slug: string } };
export const generateStaticParams = () => ACTIVITIES.map((a) => ({ slug: a.slug }));
export function generateMetadata({ params }: Props): Metadata {
  const a = getActivityBySlug(params.slug);
  return a ? { title: a.titleAr, description: a.descriptionAr } : {};
}

export default function ActivityPage({ params }: Props) {
  const a = getActivityBySlug(params.slug);
  if (!a) notFound();
  if (a.slug !== params.slug) permanentRedirect(`/activity/${a.slug}`);
  const steps = a.instructions.facilitatorSteps?.length ? [...a.instructions.facilitatorSteps, ...a.instructions.hostAr] : a.instructions.hostAr;
  const sample = a.rounds?.[0];
  return (
    <Page>
      <article className="mx-auto max-w-3xl">
        <Link href={a.audience === "kids" ? "/kids" : "/activities"} className="text-action hover:underline">{a.audience === "kids" ? "أنشطة الأطفال" : "مكتبة الأنشطة"}</Link>
        <h1 className="mt-3 text-3xl font-extrabold leading-snug sm:text-5xl sm:leading-snug">{a.titleAr}</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted"><RichText>{a.descriptionAr}</RichText></p>
        <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-line py-5 sm:grid-cols-4">
          {[
            ["المدة", minutesAr(a.duration)],
            ["العدد", `${a.minPlayers}–${a.maxPlayers}`],
            ["الهواتف", usesPhones(a) ? "يحتاجها المشاركون" : "لا يحتاجها"],
            ["الطاقة", a.energy === "high" ? "عالية" : a.energy === "medium" ? "متوسطة" : "هادئة"],
          ].map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="mt-1 font-display font-bold">{v}</dd></div>)}
        </dl>
        <div className="mt-7"><StartButton slug={a.slug} /></div>
        <h2 className="mt-12 text-2xl font-bold">كيف تديره</h2>
        <ol className="mt-4 space-y-4">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-4 text-lg leading-relaxed"><span className="font-display font-bold tabular-nums text-sky-deep">{i + 1}</span><RichText>{s}</RichText></li>
          ))}
        </ol>
        {sample && !sample.secretWordAr && (
          <>
            <h2 className="mt-12 text-2xl font-bold">من {a.rounds!.length > 1 ? roundsAr(a.rounds!.length) : "النشاط"}</h2>
            <p className="mt-4 rounded-card bg-mist p-6 font-display text-xl font-bold leading-relaxed"><RichText>{sample.promptAr}</RichText></p>
          </>
        )}
      </article>
    </Page>
  );
}
