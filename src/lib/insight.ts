// Reads the result of a round and hands the facilitator the next sentence to say.
// This is what a quiz tool does not do: it turns a vote into a conversation.

import { RoomState } from "@/types";
import { countVotes } from "./room-logic";

export interface Insight {
  kind: "silent" | "split" | "consensus" | "minority" | "spread" | "mastered" | "missed" | "mixed" | "words";
  headlineAr: string;
  askAr: string;
}

export function readRound(room: Pick<RoomState, "currentRound" | "answers" | "players">): Insight | null {
  const round = room.currentRound;
  if (!round) return null;
  const total = room.answers.length;
  if (total === 0) {
    return { kind: "silent", headlineAr: "لم تصل إجابات.", askAr: "اطرح السؤال شفهياً، واطلب رفع الأيدي لكل خيار." };
  }

  const words = room.answers.filter((a) => typeof a.answer === "string");
  if (words.length > total / 2) {
    const freq = new Map<string, number>();
    words.forEach((w) => freq.set(String(w.answer), (freq.get(String(w.answer)) ?? 0) + 1));
    const [top, n] = [...freq.entries()].sort((a, b) => b[1] - a[1])[0];
    return n > 1
      ? { kind: "words", headlineAr: `«${top}» تكررت ${n} مرات.`, askAr: `من كتب «${top}»؟ ما الذي جعلها أول ما خطر لك؟` }
      : { kind: "words", headlineAr: "كل كلمة مختلفة عن الأخرى.", askAr: "اختر كلمة لم تكتبها أنت، واسأل صاحبها عن قصتها." };
  }

  const votes = countVotes(room);
  const pct = votes.map((v) => v / total);
  if (typeof round.correctAnswer === "number") {
    const right = pct[round.correctAnswer] ?? 0;
    if (right >= 0.8) return { kind: "mastered", headlineAr: `أصاب ${Math.round(right * 100)}% منكم.`, askAr: "من يشرح للبقية كيف عرف الجواب؟" };
    if (right <= 0.35) {
      const trap = votes.map((v, i) => [v, i]).filter(([, i]) => i !== round.correctAnswer).sort((a, b) => b[0] - a[0])[0];
      const label = trap && trap[0] > 0 ? round.optionsAr?.[trap[1]] : undefined;
      return {
        kind: "missed",
        headlineAr: "سؤال أوقع أغلب المجموعة.",
        askAr: label ? `ما الذي جعل «${label}» يبدو مقنعاً؟` : "ما المعلومة التي كانت تنقصنا؟",
      };
    }
    return { kind: "mixed", headlineAr: `أصاب ${Math.round(right * 100)}% منكم.`, askAr: "اطلب من شخص أصاب أن يقنع من بجانبه في 20 ثانية." };
  }

  if (total < 3) return { kind: "spread", headlineAr: "أول الأصوات.", askAr: "ما القصة وراء اختيارك؟" };
  const order = pct.map((p, i) => ({ p, i })).sort((a, b) => b.p - a.p);
  const name = (i: number) => round.optionsAr?.[i] ?? "";
  if (order[0].p >= 0.8) {
    const lone = order.find((o) => o.p > 0 && o.i !== order[0].i);
    return lone
      ? { kind: "minority", headlineAr: "أغلبية واضحة، وصوت مختلف.", askAr: `ابدأ بمن اختار «${name(lone.i)}»: ما الذي يراه ولا نراه؟` }
      : { kind: "consensus", headlineAr: "إجماع كامل!", askAr: "من يستطيع الدفاع عن الخيار الآخر لمدة 20 ثانية؟" };
  }
  if (order.length > 1 && order[0].p - order[1].p <= 0.2 && order[0].p + order[1].p >= 0.75) {
    return { kind: "split", headlineAr: "انقسمت المجموعة نصفين.", askAr: `صوت واحد من كل جهة، 30 ثانية لكل منهما: «${name(order[0].i)}» أم «${name(order[1].i)}»؟` };
  }
  if (round.optionsAr?.length === 2) {
    return { kind: "minority", headlineAr: "كفة أثقل من الأخرى.", askAr: `ابدأ بالأقل عدداً: لماذا «${name(order[1].i)}»؟ ثم ليرد عليه واحد من الأغلبية.` };
  }
  return { kind: "spread", headlineAr: "آراء موزعة على أكثر من خيار.", askAr: "كل شخصين متجاورين: قارنا اختياركما لمدة 30 ثانية." };
}
