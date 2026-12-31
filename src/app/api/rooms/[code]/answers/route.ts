import { NextRequest } from "next/server";
import { addAnswer, toParticipantView } from "@/lib/room-logic";
import { updateRoom } from "@/lib/server/room-repo";
import { guard, json, notFound, readBody, validCode } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: { code: string } }) {
  return guard(async () => {
    if (!validCode(params.code)) return notFound();
    const body = await readBody<{ playerId: string; roundSeq: number; answer: unknown }>(req);
    if (!body || typeof body.playerId !== "string") return json({ error: "طلب غير صالح." }, 400);
    const res = await updateRoom(params.code, (s) => {
      const { room, accepted } = addAnswer(s.room, body, Date.now());
      return { room, result: accepted };
    });
    if (!res) return notFound();
    const view = toParticipantView(res.stored.room, body.playerId);
    return res.result ? json({ view }) : json({ view, error: "انتهى وقت هذه الجولة." }, 409);
  });
}
