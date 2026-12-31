import { NextRequest } from "next/server";
import { applyHostOp, HostOp, toParticipantView } from "@/lib/room-logic";
import { getRoom, updateRoom } from "@/lib/server/room-repo";
import { guard, json, notFound, readBody, sameKey, validCode } from "@/lib/server/http";

export const dynamic = "force-dynamic";
type Ctx = { params: { code: string } };

export async function GET(req: NextRequest, { params }: Ctx) {
  return guard(async () => {
    if (!validCode(params.code)) return notFound();
    const stored = await getRoom(params.code);
    if (!stored) return notFound();
    const q = req.nextUrl.searchParams;
    if (q.get("v") === String(stored.room.version)) return json({ unchanged: true });
    return sameKey(req.headers.get("x-spark-host"), stored.hostKey)
      ? json({ room: stored.room })
      : json({ view: toParticipantView(stored.room, q.get("p")) });
  });
}

/** Host commands only. The server applies the rules; the client never sends state. */
export async function POST(req: NextRequest, { params }: Ctx) {
  return guard(async () => {
    if (!validCode(params.code)) return notFound();
    const body = await readBody<{ op: HostOp; opId: string }>(req);
    if (!body?.op?.type || typeof body.opId !== "string" || body.opId.length > 64) return json({ error: "طلب غير صالح." }, 400);
    const key = req.headers.get("x-spark-host");
    const res = await updateRoom(params.code, (s) =>
      sameKey(key, s.hostKey)
        ? { room: applyHostOp(s.room, body.op, body.opId, Date.now()) ?? s.room, result: true }
        : { room: s.room, result: false }
    );
    if (!res) return notFound();
    return res.result ? json({ room: res.stored.room }) : json({ error: "هذه الغرفة يديرها ميسّر آخر." }, 403);
  });
}
