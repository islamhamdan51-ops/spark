"use client";
import { useParams } from "next/navigation";
import { HostRoom } from "@/components/live/HostRoom";
export default function HostPage() {
  const { roomCode } = useParams<{ roomCode: string }>();
  return <HostRoom key={roomCode} code={roomCode} />;
}
