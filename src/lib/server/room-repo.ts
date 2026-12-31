// Where live rooms are kept. Three interchangeable stores, all with compare-and-swap writes,
// so two phones answering in the same instant can never overwrite each other:
//   1. Firebase Realtime Database (REST)  when FIREBASE_DATABASE_URL is set
//   2. Netlify Blobs                      automatically on Netlify, no setup
//   3. Memory                             local development and single-process servers
import { randomInt } from "crypto";
import { getStore } from "@netlify/blobs";
import { RoomState } from "@/types";

export interface StoredRoom {
  room: RoomState;
  hostKey: string;
}
interface Versioned {
  value: StoredRoom;
  tag: string;
}
export interface RoomStore {
  read(code: string): Promise<Versioned | null>;
  /** tag === null means "create only if absent". Resolves false when someone else wrote first. */
  write(code: string, value: StoredRoom, tag: string | null): Promise<boolean>;
}

export const ROOM_TTL_MS = 12 * 60 * 60 * 1000;

export function memoryStore(map = new Map<string, Versioned>()): RoomStore {
  let n = 0;
  return {
    async read(code) {
      const hit = map.get(code);
      return hit ? { value: structuredClone(hit.value), tag: hit.tag } : null;
    },
    async write(code, value, tag) {
      if ((map.get(code)?.tag ?? null) !== tag) return false;
      if (tag === null) {
        const cutoff = Date.now() - ROOM_TTL_MS;
        map.forEach((v, k) => v.value.room.updatedAt < cutoff && map.delete(k));
      }
      map.set(code, { value: structuredClone(value), tag: `${Date.now()}-${++n}` });
      return true;
    },
  };
}

export function blobStore(options: Parameters<typeof getStore>[0]): RoomStore {
  const store = getStore(options as { name: string; consistency: "strong" });
  return {
    async read(code) {
      const hit = await store.getWithMetadata(code, { type: "json", consistency: "strong" });
      return hit?.etag ? { value: hit.data as StoredRoom, tag: hit.etag } : null;
    },
    async write(code, value, tag) {
      const res = await store.setJSON(code, value, tag === null ? { onlyIfNew: true } : { onlyIfMatch: tag });
      return res.modified;
    },
  };
}

export function firebaseStore(baseUrl: string, secret?: string, doFetch: typeof fetch = fetch): RoomStore {
  const url = (code: string) =>
    `${baseUrl.replace(/\/$/, "")}/spark_rooms/${code}.json${secret ? `?auth=${encodeURIComponent(secret)}` : ""}`;
  return {
    async read(code) {
      const res = await doFetch(url(code), { headers: { "X-Firebase-ETag": "true" }, cache: "no-store" });
      if (!res.ok) throw new Error(`Firebase read failed (${res.status})`);
      const data = (await res.json()) as { json: string } | null;
      // Stored as one string: Realtime Database silently drops empty arrays.
      return data ? { value: JSON.parse(data.json), tag: res.headers.get("ETag") ?? "" } : null;
    },
    async write(code, value, tag) {
      const res = await doFetch(url(code), {
        method: "PUT",
        headers: { "Content-Type": "application/json", "if-match": tag ?? "null_etag" },
        body: JSON.stringify({ json: JSON.stringify(value), updatedAt: value.room.updatedAt }),
        cache: "no-store",
      });
      if (res.status === 412) return false;
      if (!res.ok) throw new Error(`Firebase write failed (${res.status})`);
      return true;
    },
  };
}

const g = globalThis as typeof globalThis & {
  __sparkRooms?: Map<string, Versioned>;
  netlifyBlobsContext?: string;
};

export class NoSharedStore extends Error {
  constructor() {
    super("No shared room store: set FIREBASE_DATABASE_URL");
  }
}

function pickStore(): RoomStore {
  // The NEXT_PUBLIC_ name is what SPARK used before v4: keep existing deployments working.
  const firebase = process.env.FIREBASE_DATABASE_URL || process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL;
  if (firebase) return firebaseStore(firebase, process.env.FIREBASE_DATABASE_SECRET);
  if (process.env.NETLIFY_BLOBS_CONTEXT || g.netlifyBlobsContext || process.env.NETLIFY) {
    return blobStore({ name: "spark-rooms", consistency: "strong" });
  }
  // Vercel spreads requests over instances with separate memory: a room would vanish mid-session.
  if (process.env.VERCEL) throw new NoSharedStore();
  return memoryStore((g.__sparkRooms ??= new Map()));
}

export async function getRoom(code: string, store = pickStore()): Promise<StoredRoom | null> {
  const hit = await store.read(code);
  return hit && Date.now() - hit.value.room.updatedAt < ROOM_TTL_MS ? hit.value : null;
}

/** Read, change, write; on a collision re-read and try again so no update is ever lost. */
export async function updateRoom<T>(
  code: string,
  change: (stored: StoredRoom) => { room: RoomState; result: T },
  store = pickStore()
): Promise<{ stored: StoredRoom; result: T } | null> {
  for (let attempt = 0; attempt < 25; attempt++) {
    const hit = await store.read(code);
    if (!hit || Date.now() - hit.value.room.updatedAt >= ROOM_TTL_MS) return null;
    const { room, result } = change(hit.value);
    if (room === hit.value.room) return { stored: hit.value, result };
    const stored = { ...hit.value, room };
    if (await store.write(code, stored, hit.tag)) return { stored, result };
    await new Promise((r) => setTimeout(r, Math.random() * Math.min(400, 20 * 2 ** attempt)));
  }
  throw new Error("Room is too busy");
}

export async function createRoom(
  make: (code: string) => RoomState,
  hostKey: string,
  store = pickStore()
): Promise<RoomState> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = String(randomInt(100000, 1000000));
    const room = make(code);
    const old = await store.read(code);
    if (old && Date.now() - old.value.room.updatedAt < ROOM_TTL_MS) continue;
    if (await store.write(code, { room, hostKey }, old?.tag ?? null)) return room;
  }
  throw new Error("Could not allocate a room code");
}
