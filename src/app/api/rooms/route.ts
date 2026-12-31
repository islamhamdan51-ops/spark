import { randomUUID } from "crypto";
import { NextRequest } from "next/server";
import { getActivityBySlug } from "@/data/activities";
import { newRoom } from "@/lib/room-logic";
import { createRoom } from "@/lib/server/room-repo";
import { guard, json, readBody } from "@/lib/server/http";
import { SparkSession } from "@/types";

export const dynamic = "force-dynamic";

function validSession(s: SparkSession | undefined): boolean {
  return (
    !s ||
    (Array.isArray(s.stages) && s.stages.length > 0 && s.stages.length <= 20 &&
      s.stages.every((x) => typeof x?.activity?.slug === "string" && Boolean(x.activity.instructions) && x.durationMinutes > 0))
  );
}

export async function POST(req: NextRequest) {
  return guard(async () => {
    const body = await readBody<{ slug?: string; session?: SparkSession }>(req);
    if (!body || !validSession(body.session) || (!body.session && !getActivityBySlug(body.slug ?? ""))) {
      return json({ error: "طلب غير صالح." }, 400);
    }
    const hostKey = randomUUID();
    const room = await createRoom(
      (code) => newRoom({ code, now: Date.now(), slug: body.slug, session: body.session }),
      hostKey
    );
    return json({ room, hostKey }, 201);
  });
}
