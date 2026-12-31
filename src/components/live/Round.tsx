"use client";
import { useEffect, useMemo, useState } from "react";
import { Check, Eye, EyeOff, MessageCircle, Pause, Play, RotateCcw } from "lucide-react";
import { ActivityRound, Player, RoomState } from "@/types";
import { COUNTDOWN_MS, countVotes, roomActivity, totalRounds } from "@/lib/room-logic";
import { readRound } from "@/lib/insight";
import { sounds } from "@/lib/sound";
import { playersAr, pointsAr, RichText } from "@/components/ui/Text";
import { MEMORY_MS, optionStyle } from "./options";
import { mmss, useElapsed } from "./use-clock";

export function Countdown({ startedAt, compact }: { startedAt: number; compact?: boolean }) {
  const elapsed = useElapsed(startedAt, true, 80);
  const n = Math.max(1, Math.ceil((COUNTDOWN_MS - elapsed) / 1000));
  return (
    <div className="flex flex-1 flex-col items-center justify-center rounded-[28px] bg-night py-16 text-center text-white" role="timer">
      <p className={compact ? "text-lg text-sky" : "text-2xl text-sky sm:text-4xl"}>استعدوا</p>
      <p key={n} className={`animate-beat font-display font-extrabold leading-none tabular-nums text-ember ${compact ? "mt-3 text-[8rem]" : "mt-6 text-[11rem] sm:text-[18rem]"}`}>{Math.min(3, n)}</p>
    </div>
  );
}

const isCloud = (type: string, round?: ActivityRound) => type === "WORD_CLOUD" || !round?.optionsAr?.length;

function Cloud({ room }: { room: RoomState }) {
  const words = useMemo(() => {
    const m = new Map<string, number>();
    room.answers.forEach((a) => {
      const w = typeof a.answer === "number" ? room.currentRound?.optionsAr?.[a.answer] ?? "" : a.answer;
      m.set(w, (m.get(w) ?? 0) + 1);
    });
    return [...m.entries()];
  }, [room.answers, room.currentRound]);
  const max = Math.max(1, ...words.map(([, n]) => n));
  return (
    <div className="flex min-h-48 flex-wrap items-center justify-center gap-x-8 gap-y-3" aria-live="polite">
      {words.length === 0 && <p className="text-xl text-muted">الكلمات ستظهر هنا فور وصولها.</p>}
      {words.map(([w, n], i) => (
        <span key={w} className={`animate-pop font-display font-bold ${i % 3 === 0 ? "text-action" : i % 3 === 1 ? "text-sky-deep" : "text-ink"}`} style={{ fontSize: `${1.4 + (n / max) * 2.2}rem`, lineHeight: 1.3 }}>
          {w}{n > 1 && <sup className="ms-1 text-base text-muted">{n}</sup>}
        </span>
      ))}
    </div>
  );
}

export function PlayingRound({ room }: { room: RoomState }) {
  const round = room.currentRound!;
  const activity = roomActivity(room);
  const elapsed = useElapsed(room.phaseStartedAt, true);
  const left = Math.max(0, Math.ceil(room.roundTimer - elapsed / 1000));
  const memorizing = Boolean(round.memoryItems) && elapsed < MEMORY_MS;
  const cloud = isCloud(activity.type, round);
  useEffect(() => { if (left > 0 && left <= 4) sounds.playTick(left === 1); }, [left]);

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center gap-5">
        <span className="shrink-0 text-lg text-muted">الجولة {room.currentRoundIndex + 1} من {totalRounds(room)}</span>
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-mist">
          <div className={`h-full rounded-full transition-[width] duration-200 ease-linear ${left <= 5 ? "bg-ember" : "bg-sky-deep"}`} style={{ width: `${Math.max(0, 100 - elapsed / (room.roundTimer * 10))}%` }} />
        </div>
        <span role="timer" className="w-16 text-end font-display text-4xl font-extrabold tabular-nums">{left}</span>
      </div>

      {memorizing ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-10 py-10 text-center">
          <h2 className="text-3xl font-bold sm:text-5xl">احفظوا ما ترون</h2>
          <p className="flex flex-wrap justify-center gap-8 text-6xl sm:text-8xl">{round.memoryItems!.map((m) => <span key={m}>{m}</span>)}</p>
        </div>
      ) : (
        <>
          <div className="flex flex-1 flex-col items-center justify-center py-8 text-center sm:py-12">
            {round.media && ["emoji", "icon"].includes(round.media.type) && <p className="mb-6 text-7xl sm:text-9xl">{round.media.content}</p>}
            <h2 className="max-w-5xl animate-rise text-3xl font-bold leading-snug sm:text-5xl sm:leading-snug 2xl:text-6xl 2xl:leading-snug"><RichText>{round.promptAr}</RichText></h2>
            {round.subtitleAr && <p className="mt-5 max-w-3xl text-xl text-muted sm:text-2xl"><RichText>{round.subtitleAr}</RichText></p>}
          </div>
          {cloud ? <Cloud room={room} /> : (
            <ul className="grid gap-3 sm:gap-4 md:grid-cols-2">
              {round.optionsAr!.map((o, i) => (
                <li key={i} className={`flex min-h-20 items-center gap-5 rounded-card px-5 py-4 text-xl font-semibold text-white sm:min-h-28 sm:px-7 sm:text-3xl ${optionStyle(i).solid}`}>
                  <span className="font-display font-extrabold opacity-75">{optionStyle(i).letter}</span><RichText>{o}</RichText>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <p className="mt-6 text-center text-xl text-muted" aria-live="polite">
        أجاب <strong className="font-display tabular-nums text-ink">{room.answers.length}</strong> من {room.players.length}
      </p>
    </div>
  );
}

export function RoundResults({ room }: { room: RoomState }) {
  const round = room.currentRound!;
  const activity = roomActivity(room);
  const votes = countVotes(room);
  const total = Math.max(1, room.answers.length);
  const insight = readRound(room);
  const scored = round.correctAnswer !== undefined;
  const cloud = activity.type === "WORD_CLOUD" || !round.optionsAr?.length;
  return (
    <div className="flex flex-1 flex-col gap-7">
      <h2 className="max-w-5xl text-2xl font-bold leading-snug sm:text-4xl sm:leading-snug"><RichText>{round.promptAr}</RichText></h2>
      {cloud ? <Cloud room={room} /> : (
        <ul className="space-y-3">
          {round.optionsAr!.map((o, i) => {
            const right = scored && round.correctAnswer === i;
            const pct = Math.round((votes[i] / total) * 100);
            return (
              <li key={i} className={`relative overflow-hidden rounded-card border-2 ${right ? "border-good" : "border-transparent"} ${scored && !right ? "opacity-60" : ""}`}>
                <div className={`absolute inset-y-0 start-0 transition-[width] duration-700 ${optionStyle(i).soft}`} style={{ width: `${pct}%` }} />
                <div className="relative flex min-h-16 items-center gap-4 px-4 py-3 text-lg sm:min-h-20 sm:px-6 sm:text-2xl">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display font-bold text-white ${right ? "bg-good" : optionStyle(i).solid}`}>{right ? <Check className="h-6 w-6" aria-label="الإجابة الصحيحة" /> : optionStyle(i).letter}</span>
                  <span className="flex-1 font-semibold"><RichText>{o}</RichText></span>
                  <span className="font-display font-bold tabular-nums">{pct}%<span className="ms-2 font-sans text-base font-normal text-muted">({votes[i]})</span></span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {round.explanationAr && <p className="max-w-4xl text-lg leading-loose sm:text-xl sm:leading-loose"><RichText>{round.explanationAr}</RichText></p>}
      {insight && (
        <div className="flex animate-rise items-start gap-4 rounded-card bg-night p-5 text-white sm:p-7">
          <MessageCircle className="mt-1 h-7 w-7 shrink-0 text-ember" aria-hidden />
          <div><p className="text-lg text-sky">{insight.headlineAr}</p><p className="mt-1 font-display text-xl font-bold leading-relaxed sm:text-3xl sm:leading-relaxed">{insight.askAr}</p></div>
        </div>
      )}
      {scored && <Leaders players={room.players} limit={5} />}
    </div>
  );
}

export function Leaders({ players, limit }: { players: Player[]; limit: number }) {
  const top = [...players].filter((p) => p.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
  if (!top.length) return null;
  return (
    <section aria-label="الصدارة">
      <ol className="flex flex-wrap gap-x-8 gap-y-3">
        {top.map((p, i) => (
          <li key={p.id} className="flex items-center gap-2.5 text-lg">
            <span className={`font-display font-extrabold tabular-nums ${i === 0 ? "text-2xl text-action" : "text-muted"}`}>{i + 1}</span>
            <span className="text-2xl" aria-hidden>{p.avatar}</span><span className="font-semibold">{p.nickname}</span>
            <span className="tabular-nums text-muted">{pointsAr(p.score)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Phone-free activities: the facilitator's script, prompt cards and a clock the room can see. */
export function Facilitate({ room }: { room: RoomState }) {
  const activity = roomActivity(room);
  const cards = activity.rounds ?? [];
  const [card, setCard] = useState(0);
  const [reveal, setReveal] = useState(false);
  const [length, setLength] = useState(60);
  const [left, setLeft] = useState(60);
  const [running, setRunning] = useState(false);
  const round = cards[card];
  const steps = activity.instructions.facilitatorSteps?.length ? activity.instructions.facilitatorSteps : activity.instructions.hostAr;

  useEffect(() => {
    const s = round?.timeLimit && round.timeLimit >= 30 ? round.timeLimit : 60;
    setLength(s); setLeft(s); setRunning(false); setReveal(false);
  }, [round, activity.slug]);
  useEffect(() => {
    if (!running) return;
    const end = Date.now() + left * 1000;
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) { setRunning(false); sounds.playCelebration(); }
    }, 200);
    return () => clearInterval(t);
    // `left` is only the starting point of a run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  useEffect(() => { if (running && left > 0 && left <= 4) sounds.playTick(left === 1); }, [left, running]);

  return (
    <div className="grid flex-1 gap-8 lg:grid-cols-[1.5fr_1fr]">
      <div className="flex flex-col justify-center">
        <p className="text-lg text-muted">{activity.titleAr}{cards.length > 1 ? `، بطاقة ${card + 1} من ${cards.length}` : ""}</p>
        <h2 key={card} className="mt-4 animate-rise text-3xl font-bold leading-snug sm:text-5xl sm:leading-snug"><RichText>{round?.promptAr ?? activity.instructions.overviewAr}</RichText></h2>
        {round?.subtitleAr && <p className="mt-4 text-xl leading-relaxed text-muted"><RichText>{round.subtitleAr}</RichText></p>}
        {round?.actionPromptAr && <p className="mt-4 text-xl leading-relaxed">{round.actionPromptAr}</p>}
        {round?.secretWordAr && (
          <div className="mt-6">
            <button onClick={() => setReveal((v) => !v)} className="btn-line min-h-14">{reveal ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />} {reveal ? "أخفِ الكلمة" : "اكشف الكلمة للممثل فقط"}</button>
            {reveal ? <p className="mt-4 font-display text-3xl font-bold text-action">{round.secretWordAr}</p> : <p className="mt-2 text-muted">أدر الشاشة عن الجمهور قبل الكشف.</p>}
          </div>
        )}
        {typeof round?.correctAnswer === "number" && (
          <div className="mt-6"><button onClick={() => setReveal((v) => !v)} className="btn-line min-h-14">{reveal ? "أخفِ الجواب" : "اكشف الجواب"}</button>
            {reveal && <p className="mt-4 font-display text-3xl font-bold text-good">{round.optionsAr?.[round.correctAnswer]}</p>}</div>
        )}
        {cards.length > 1 && (
          <div className="mt-8 flex gap-3">
            <button className="btn-soft min-h-12" disabled={card === cards.length - 1} onClick={() => setCard(card + 1)}>البطاقة التالية</button>
            <button className="btn min-h-12 text-muted" disabled={card === 0} onClick={() => setCard(card - 1)}>السابقة</button>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-6">
        <div className="rounded-[28px] bg-night p-6 text-center text-white">
          <p role="timer" className={`font-display text-7xl font-extrabold tabular-nums sm:text-8xl ${left <= 5 && left < length ? "text-ember" : ""}`}>{mmss(left)}</p>
          <div className="mt-4 flex justify-center gap-2">
            <button onClick={() => { if (left === 0) setLeft(length); setRunning(!running); }} className="btn min-h-12 bg-ember px-6 text-night hover:bg-white">{running ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />} {running ? "أوقف" : "شغّل"}</button>
            <button onClick={() => { setRunning(false); setLeft(length); }} aria-label="أعد المؤقت" className="btn min-h-12 text-sky hover:bg-white/10"><RotateCcw className="h-5 w-5" /></button>
          </div>
          <div className="mt-3 flex justify-center gap-1" role="group" aria-label="مدة المؤقت">
            {[30, 60, 120, 300].map((s) => <button key={s} aria-pressed={length === s} onClick={() => { setRunning(false); setLength(s); setLeft(s); }} className={`min-h-11 rounded-lg px-3 text-sm tabular-nums ${length === s ? "bg-white/15 text-white" : "text-sky hover:text-white"}`}>{mmss(s)}</button>)}
          </div>
        </div>
        <div>
          <h3 className="text-lg font-bold">خطوات التنفيذ</h3>
          <ol className="mt-3 space-y-3">{steps.map((s, i) => <li key={i} className="flex gap-3 leading-relaxed"><span className="font-display font-bold text-sky-deep">{i + 1}</span><RichText>{s}</RichText></li>)}</ol>
        </div>
      </div>
    </div>
  );
}
export const joinedAr = (n: number) => (n ? `انضم ${playersAr(n)}` : "بانتظار أول مشارك");
