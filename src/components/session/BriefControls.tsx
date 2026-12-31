"use client";
import { Minus, Plus } from "lucide-react";
import { AudienceType, EnergyLevel } from "@/types";
import { GOALS, SessionBrief } from "@/lib/session-engine";

const AUDIENCES: [AudienceType, string][] = [["adults", "كبار وشباب"], ["kids", "أطفال"], ["mixed", "عائلة ومختلط"]];
const ENERGIES: [EnergyLevel, string][] = [["calm", "منخفضة"], ["medium", "متوسطة"], ["high", "عالية"]];

function Stepper({ label, value, unit, steps, onChange }: { label: string; value: number; unit: string; steps: number[]; onChange: (n: number) => void }) {
  const next = steps.find((s) => s > value) ?? steps[steps.length - 1];
  const prev = [...steps].reverse().find((s) => s < value) ?? steps[0];
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-muted">{label}</p>
      <div className="flex h-12 items-center justify-between rounded-xl border border-line bg-surface px-1">
        <button type="button" className="icon-btn h-10 w-10" onClick={() => onChange(prev)} disabled={value <= steps[0]} aria-label={`إنقاص ${label}`}><Minus className="h-4 w-4" /></button>
        <output className="font-display text-lg font-bold tabular-nums">{value} <span className="font-sans text-sm font-normal text-muted">{unit}</span></output>
        <button type="button" className="icon-btn h-10 w-10" onClick={() => onChange(next)} disabled={value >= steps[steps.length - 1]} aria-label={`زيادة ${label}`}><Plus className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

function Segments<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-muted">{label}</legend>
      <div className="flex h-12 rounded-xl border border-line bg-surface p-1">
        {options.map(([id, text]) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
            className={`flex-1 rounded-lg px-1.5 text-sm font-medium transition-colors ${value === id ? "bg-action text-white" : "text-muted hover:text-ink"}`}>
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function BriefControls({ brief, onChange }: { brief: SessionBrief; onChange: (b: SessionBrief) => void }) {
  const set = (patch: Partial<SessionBrief>) => onChange({ ...brief, ...patch });
  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-muted">أريدهم أن</legend>
        <div className="flex flex-wrap gap-2">
          {GOALS.map((g) => (
            <button key={g.id} type="button" aria-pressed={brief.goal === g.id} onClick={() => set({ goal: g.id })} className={`chip ${brief.goal === g.id ? "chip-on" : ""}`}>
              {g.labelAr}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Stepper label="عدد الحاضرين" unit="شخص" value={brief.participants} steps={[4, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 150]} onChange={(participants) => set({ participants })} />
        <Stepper label="الوقت المتاح" unit="دقيقة" value={brief.minutes} steps={[5, 10, 15, 20, 25, 30, 40, 45, 60, 75, 90, 120]} onChange={(minutes) => set({ minutes })} />
        <Segments label="من هم؟" value={brief.audience} options={AUDIENCES} onChange={(audience) => set({ audience })} />
        <Segments label="طاقتهم الآن" value={brief.energy} options={ENERGIES} onChange={(energy) => set({ energy })} />
        <Segments label="هواتف المشاركين" value={brief.phones ? "yes" : "no"} options={[["yes", "نستخدمها"], ["no", "بدونها"]]} onChange={(v) => set({ phones: v === "yes" })} />
      </div>
    </div>
  );
}
