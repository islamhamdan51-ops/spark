"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Eye, WifiOff } from "lucide-react";
import { usePlayerRoom } from "@/lib/room-client";
import { MAX_TEXT_ANSWER } from "@/lib/room-logic";
import { sounds } from "@/lib/sound";
import { Mark } from "@/components/ui/Chrome";
import { playersAr, pointsAr, RichText } from "@/components/ui/Text";
import { Countdown } from "./Round";
import { MEMORY_MS, optionStyle } from "./options";
import { useElapsed } from "./use-clock";

function Centre({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="flex flex-1 animate-rise flex-col items-center justify-center gap-4 text-center"><h1 className="text-3xl font-extrabold leading-snug">{title}</h1>{children}</div>;
}

export function PlayRoom({ code, playerId, embedded }: { code: string; playerId: string; embedded?: boolean }) {
  const { view: v, answer, mine, online, error } = usePlayerRoom(code, playerId);
  const [text, setText] = useState("");
  const open = v?.status === "PLAYING_ROUND";
  const elapsed = useElapsed(v?.phaseStartedAt ?? 0, open);
  useEffect(() => setText(""), [v?.roundSeq]);

  const shell = `flex flex-col bg-page ${embedded ? "h-full overflow-y-auto" : "min-h-dvh"}`;
  if (error || !v) {
    return (
      <div className={`${shell} p-6`}>
        <Centre title={error ? "انتهت الغرفة" : "نتصل بالغرفة..."}>{error && <><p className="text-muted">{error}</p><Link href="/join" className="btn-main">أدخل رمزاً آخر</Link></>}</Centre>
      </div>
    );
  }
  if (!v.me) {
    return <div className={`${shell} p-6`}><Centre title="لست في هذه الغرفة"><p className="text-muted">ادخل باسمك لتشارك.</p><Link href={`/join?code=${code}`} className="btn-main">انضم الآن</Link></Centre></div>;
  }

  const round = v.round;
  const left = Math.max(0, Math.ceil(v.roundTimer - elapsed / 1000));
  const options = round?.optionsAr ?? [];
  const cloud = v.activityType === "WORD_CLOUD" || !options.length;
  const memorizing = Boolean(round?.memoryItems) && elapsed < MEMORY_MS;
  const send = (value: string | number) => { sounds.playSelect(); if ("vibrate" in navigator) navigator.vibrate?.(15); void answer(value); };
  const right = round?.correctAnswer;
  const won = right !== undefined && v.myAnswer?.answer === right;

  return (
    <div className={shell}>
      <header className="flex items-center gap-3 border-b border-line px-5 py-3">
        <span className="text-2xl" aria-hidden>{v.me.avatar}</span>
        <p className="min-w-0 flex-1 truncate font-display font-bold">{v.me.nickname}</p>
        {!online ? <span role="status" className="flex items-center gap-1.5 text-sm font-semibold text-bad"><WifiOff className="h-4 w-4" /> اتصال ضعيف</span>
          : v.isScored && <span className="tabular-nums text-muted">{pointsAr(v.me.score)}</span>}
      </header>
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col p-5">
        {v.status === "LOBBY" && <Centre title={`أهلاً ${v.me.nickname}، أنت معنا`}><p className="text-lg text-muted">نبدأ حين يضغط الميسّر زر البداية. في الغرفة الآن {playersAr(v.playerCount)}.</p></Centre>}
        {v.status === "COUNTDOWN" && <Countdown startedAt={v.phaseStartedAt} compact />}
        {open && round && (
          <>
            <div className="flex items-center gap-4">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-mist"><div className={`h-full rounded-full transition-[width] duration-200 ease-linear ${left <= 5 ? "bg-ember" : "bg-sky-deep"}`} style={{ width: `${Math.max(0, 100 - elapsed / (v.roundTimer * 10))}%` }} /></div>
              <span role="timer" className="w-9 text-end font-display text-2xl font-extrabold tabular-nums">{left}</span>
            </div>
            {memorizing ? <Centre title="انظر إلى الشاشة واحفظ"><Eye className="h-12 w-12 text-sky-deep" aria-hidden /></Centre>
              : mine !== undefined ? (
                <Centre title="وصلت إجابتك">
                  <p className={`flex items-center gap-2 rounded-xl px-5 py-3 text-xl font-semibold ${typeof mine === "number" ? `text-white ${optionStyle(mine).solid}` : "bg-mist"}`}><Check className="h-5 w-5 shrink-0" /> <RichText>{typeof mine === "number" ? options[mine] : mine}</RichText></p>
                  <p className="text-muted">تظهر النتيجة على الشاشة بعد قليل.</p>
                </Centre>
              ) : left === 0 ? <Centre title="انتهى الوقت" /> : (
                <>
                  <h1 className="my-6 text-xl font-bold leading-relaxed sm:text-2xl sm:leading-relaxed"><RichText>{round.promptAr}</RichText></h1>
                  {cloud ? (
                    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (text.trim()) send(text.trim()); }}>
                      <input className="field h-16 text-center text-xl" value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_TEXT_ANSWER} placeholder="اكتب إجابتك" aria-label="إجابتك" enterKeyHint="send" />
                      <button className="btn-main min-h-14 w-full text-lg" disabled={!text.trim()}>أرسل</button>
                      {options.length > 0 && <div className="flex flex-wrap justify-center gap-2 pt-2">{options.map((o) => <button type="button" key={o} onClick={() => send(o)} className="chip min-h-12 text-base">{o}</button>)}</div>}
                    </form>
                  ) : (
                    <div className="flex flex-1 flex-col gap-3">
                      {options.map((o, i) => (
                        <button key={i} onClick={() => send(i)} className={`flex min-h-[4.5rem] flex-1 items-center gap-4 rounded-card px-5 py-3 text-start text-lg font-semibold text-white transition-transform active:scale-[.98] sm:max-h-32 ${optionStyle(i).solid}`}>
                          <span className="font-display text-xl font-extrabold opacity-75">{optionStyle(i).letter}</span><RichText>{o}</RichText>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
          </>
        )}
        {v.status === "ROUND_RESULTS" && round && (right !== undefined ? (
          <Centre title={won ? "أصبت!" : v.myAnswer ? "ليست هذه المرة" : "فاتتك هذه الجولة"}>
            {won && <p className="animate-pop font-display text-5xl font-extrabold text-action">+{v.myAnswer!.points}</p>}
            {!won && typeof right === "number" && <p className="text-lg">الجواب: <strong><RichText>{options[right]}</RichText></strong></p>}
            {round.explanationAr && <p className="leading-loose text-muted"><RichText>{round.explanationAr}</RichText></p>}
            {v.rank && v.me.score > 0 && <p className="text-muted">ترتيبك {v.rank} من {v.playerCount}</p>}
          </Centre>
        ) : (
          <Centre title="انظر إلى الشاشة">
            {typeof mine === "number" && v.votes && <p className="text-lg text-muted">{v.votes[mine] > 1 ? `اختار مثلك ${v.votes[mine] - 1} من الحاضرين.` : "أنت الوحيد الذي اختار هذا. استعد لتخبرنا لماذا!"}</p>}
          </Centre>
        ))}
        {v.status === "FACILITATING" && <Centre title="ضع هاتفك جانباً"><p className="text-lg text-muted">هذا النشاط وجهاً لوجه: {v.activityTitleAr}. أبقِ الصفحة مفتوحة، ونناديك حين نحتاج هاتفك.</p></Centre>}
        {v.status === "ACTIVITY_DONE" && <Centre title="أحسنت"><p className="text-lg text-muted">{v.isScored && v.me.score > 0 ? `ترتيبك ${v.rank} من ${v.playerCount}. ` : ""}النشاط التالي يبدأ بعد لحظات.</p></Centre>}
        {v.status === "SESSION_DONE" && <Centre title={`شكراً ${v.me.nickname}`}><Mark className="h-16 w-16" />{v.me.score > 0 && <p className="text-lg">أنهيت بـ{pointsAr(v.me.score)}، في المرتبة {v.rank}.</p>}<p className="text-muted">يمكنك إغلاق الصفحة الآن.</p></Centre>}
      </main>
    </div>
  );
}
