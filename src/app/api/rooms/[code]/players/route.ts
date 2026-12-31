import { randomUUID } from "crypto";
import { NextRequest } from "next/server";
import { addPlayer, toParticipantView } from "@/lib/room-logic";
import { updateRoom } from "@/lib/server/room-repo";
import { guard, json, notFound, readBody, validCode } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: { code: string } }) {
  return guard(async () => {
    if (!validCode(params.code)) return notFound();
    const body = await readBody<{ id?: string; nickname?: string; avatar?: string }>(req);
    if (!body) return json({ error: "طلب غير صالح." }, 400);
    // The client may propose an id so that a retried join does not create a twin.
    const id = typeof body.id === "string" && /^[\w-]{16,64}$/.test(body.id) ? body.id : randomUUID();
    const res = await updateRoom(params.code, (s) => {
      const { room, player, error } = addPlayer(s.room, { id, nickname: body.nickname ?? "", avatar: body.avatar ?? "" }, Date.now());
      return { room, result: { player, error } };
    });
    if (!res) return notFound();
    if (!res.result.player) return json({ error: res.result.error }, 400);
    return json({ player: res.result.player, view: toParticipantView(res.stored.room, id) });
  });
}
