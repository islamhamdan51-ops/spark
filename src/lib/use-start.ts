"use client";
import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { SparkSession } from "@/types";
import { createRoom } from "./room-client";

/** Open a room for an activity or a whole session and go to its screen. */
export function useStart() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const start = useCallback(async (input: { slug?: string; session?: SparkSession }) => {
    setBusy(true);
    setError(null);
    try {
      router.push(`/host/${await createRoom(input)}`);
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error && !/abort|fetch/i.test(e.message) ? e.message : "تعذر فتح الغرفة. تحقق من الإنترنت وحاول مرة أخرى.");
    }
  }, [router]);
  return { start, busy, error };
}
