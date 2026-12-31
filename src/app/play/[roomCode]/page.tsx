"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { PlayRoom } from "@/components/live/PlayRoom";
import { savedPlayerId } from "@/lib/room-client";
export default function PlayPage() {
  const { roomCode } = useParams<{ roomCode: string }>();
  const router = useRouter();
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const saved = savedPlayerId(roomCode);
    if (saved) setId(saved);
    else router.replace(`/join?code=${roomCode}`);
  }, [roomCode, router]);
  return id ? <PlayRoom code={roomCode} playerId={id} /> : null;
}
