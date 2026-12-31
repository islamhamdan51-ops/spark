"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Dices } from "lucide-react";
import { Mark } from "@/components/ui/Chrome";
import { joinRoom, savedPlayerId, forgetPlayer } from "@/lib/room-client";
import { MAX_NICKNAME } from "@/lib/room-logic";
import { normalizeArabic } from "@/lib/brief";
import { getRandomAvatar } from "@/lib/utils";

function JoinForm() {
  const params = useSearchParams();
  const router = useRouter();
  const given = (params.get("code") ?? "").replace(/\D/g, "").slice(0, 6);
  const [code, setCode] = useState(given);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("⚡");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => setAvatar(getRandomAvatar()), []);
  // Scanning the code again on the same phone returns to the same seat, if it still exists.
  useEffect(() => {
    const id = given && savedPlayerId(given);
    if (!id) return;
    fetch(`/api/rooms/${given}?p=${encodeURIComponent(id)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => (d.view?.me ? router.replace(`/play/${given}`) : forgetPlayer(given)))
      .catch(() => {});
  }, [given, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) return setError("الرمز مكوّن من ستة أرقام.");
    if (!name.trim()) return setError("اكتب اسماً مستعاراً للمشاركة.");
    setBusy(true);
    setError("");
    try {
      await joinRoom(code, name, avatar);
      router.push(`/play/${code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر الانضمام. حاول مرة أخرى.");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="w-full max-w-sm" noValidate>
      <h1 className="text-3xl font-extrabold">انضم إلى الجلسة</h1>
      <label className="mt-8 block font-medium" htmlFor="code">الرمز على الشاشة</label>
      <input id="code" inputMode="numeric" autoComplete="off" value={code} autoFocus={!given} dir="ltr"
        onChange={(e) => setCode(normalizeArabic(e.target.value).replace(/\D/g, "").slice(0, 6))}
        className="field mt-2 h-16 text-center font-display text-3xl font-extrabold tabular-nums tracking-[.2em]" placeholder="000000" />
      <label className="mt-6 block font-medium" htmlFor="name">اسمك المستعار</label>
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={() => setAvatar(getRandomAvatar())} className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-mist text-3xl" aria-label="غيّر الرمز التعبيري">
          {avatar}<span className="absolute -bottom-1.5 -end-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-action text-white"><Dices className="h-3.5 w-3.5" /></span>
        </button>
        <input id="name" value={name} autoFocus={Boolean(given)} maxLength={MAX_NICKNAME} autoComplete="off" onChange={(e) => setName(e.target.value)} className="field h-16 text-xl" placeholder="الصقر، نور..." />
      </div>
      <p className="mt-2 text-sm text-muted">لا نحتاج اسمك الحقيقي.</p>
      {error && <p role="alert" className="mt-4 font-medium text-bad">{error}</p>}
      <button className="btn-main mt-6 min-h-14 w-full text-lg" disabled={busy}>{busy ? "لحظة..." : "ادخل"}</button>
    </form>
  );
}

export default function JoinPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="p-5"><Link href="/" className="inline-flex items-center gap-2.5 rounded-lg"><Mark /><span className="font-display text-xl font-bold">شرارة</span></Link></header>
      <main className="flex flex-1 justify-center px-5 pb-10 pt-6 sm:items-center sm:pt-0"><Suspense><JoinForm /></Suspense></main>
    </div>
  );
}
