import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";

import { NoSharedStore } from "./room-repo";

export const MAX_BODY = 400_000;

export function json(body: object, status = 200) {
  return NextResponse.json({ now: Date.now(), ...body }, { status, headers: { "Cache-Control": "no-store" } });
}

export const notFound = () => json({ error: "لا توجد غرفة بهذا الرمز. تأكد من الأرقام الستة على شاشة الميسّر." }, 404);
export const validCode = (code: string) => /^\d{6}$/.test(code);

export function sameKey(a: string | null, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

export async function readBody<T>(req: NextRequest): Promise<T | null> {
  try {
    const text = await req.text();
    return text.length > MAX_BODY ? null : (JSON.parse(text) as T);
  } catch {
    return null;
  }
}

export async function guard(run: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await run();
  } catch (err) {
    console.error("[spark rooms]", err);
    if (err instanceof NoSharedStore) return json({ error: "الجلسات بالهواتف غير مفعّلة على هذا الموقع بعد." }, 501);
    return json({ error: "تعذر الوصول إلى الغرفة الآن. حاول مرة أخرى." }, 503);
  }
}
