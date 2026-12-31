// SPARK's signature: a session drawn as the energy of the room over time.
import { SessionRhythmStage, SessionStage } from "@/types";
import { STAGE_LABELS } from "@/lib/session-engine";

const LEVEL: Record<SessionRhythmStage, number> = {
  ICEBREAKER: 0.52, ENERGY: 0.95, TEAMWORK: 0.8, LEARNING: 0.66, CREATIVE: 0.72, DISCUSSION: 0.44, VALUES: 0.4, REFLECTION: 0.24, CLOSING: 0.2,
};
const W = 1000, H = 200, PAD = 26;

export function EnergyCurve({ stages, current, className = "", labels = true }: {
  stages: SessionStage[]; current?: number; className?: string; labels?: boolean;
}) {
  const total = stages.reduce((a, s) => a + s.durationMinutes, 0) || 1;
  let t = 0;
  // Right to left, like the reader.
  const pts = stages.map((s) => {
    const mid = (t + s.durationMinutes / 2) / total;
    t += s.durationMinutes;
    return { x: W - mid * W, y: H - PAD - LEVEL[s.stageType] * (H - PAD * 2), s };
  });
  if (!pts.length) return null;
  const all = [{ x: W, y: H - PAD - 0.22 * (H - PAD * 2) }, ...pts, { x: 0, y: pts[pts.length - 1].y + 10 }];
  let d = `M${all[0].x},${all[0].y}`;
  for (let i = 1; i < all.length; i++) {
    const a = all[i - 1], b = all[i], m = (a.x + b.x) / 2;
    d += ` C${m},${a.y} ${m},${b.y} ${b.x},${b.y}`;
  }
  const summary = stages.map((s) => `${STAGE_LABELS[s.stageType]} ${s.durationMinutes} د`).join("، ");
  return (
    <figure className={className} role="img" aria-label={`منحنى طاقة الجلسة: ${summary}`}>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-28 w-full sm:h-40" aria-hidden>
          <path d={`${d} L0,${H} L${W},${H} Z`} className="fill-sky/25" />
          <path key={d} d={d} pathLength={1} strokeDasharray={1} fill="none" className="animate-draw stroke-sky-deep" strokeWidth={4} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {pts.map((p, i) => {
          const live = current === i;
          const past = current !== undefined && i < current;
          return (
            <span
              key={p.s.id}
              aria-hidden
              style={{ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white ${
                live || current === undefined ? "bg-ember" : past ? "bg-action" : "bg-sky"
              } ${live ? "h-6 w-6" : "h-4 w-4"}`}
            />
          );
        })}
      </div>
      {labels && (
        <div className="mt-2 flex text-center text-[11px] leading-tight text-muted sm:text-sm" aria-hidden>
          {stages.map((s, i) => (
            <span key={s.id} style={{ flex: s.durationMinutes }} className={`min-w-0 px-0.5 ${current === i ? "font-bold text-ink" : ""}`}>
              {STAGE_LABELS[s.stageType]}
            </span>
          ))}
        </div>
      )}
    </figure>
  );
}
