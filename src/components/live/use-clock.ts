"use client";
import { useEffect, useState } from "react";
import { serverNow } from "@/lib/room-client";

/** Milliseconds since `start` on the server clock, refreshed while `active`. */
export function useElapsed(start: number, active: boolean, every = 200): number {
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    setNow(serverNow());
    if (!active) return;
    const t = setInterval(() => setNow(serverNow()), every);
    return () => clearInterval(t);
  }, [start, active, every]);
  return Math.max(0, now - start);
}
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
