import Link from "next/link";

/** Why a room did not open, and the way forward when this site cannot host phones. */
export function StartError({ error, phonesOff, onPhoneFree }: { error: string | null; phonesOff: boolean; onPhoneFree?: () => void }) {
  if (!error) return null;
  return (
    <div role="alert" className="mt-3 flex flex-wrap items-center gap-3">
      <p className="font-medium text-bad">{error}</p>
      {phonesOff && (onPhoneFree
        ? <button onClick={onPhoneFree} className="btn-line">حوّلها إلى جلسة بلا هواتف</button>
        : <Link href="/activities?phones=no" className="btn-line">أنشطة بلا هواتف</Link>)}
    </div>
  );
}
