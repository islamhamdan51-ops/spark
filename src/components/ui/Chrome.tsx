import Link from "next/link";

export function Mark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="9" className="fill-action" />
      <path d="M5 22c5 0 5-11 11-11s5 7 11 7" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <circle cx="16" cy="11" r="4" className="fill-ember" />
    </svg>
  );
}

const LINKS = [
  { href: "/sessions", label: "صمّم جلسة" },
  { href: "/activities", label: "الأنشطة" },
  { href: "/kids", label: "الأطفال" },
];

export function Navbar() {
  return (
    <header className="no-print sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
      <div className="shell flex h-16 items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 rounded-lg">
          <Mark />
          <span className="font-display text-xl font-bold">شرارة</span>
        </Link>
        <nav aria-label="التنقل الرئيسي" className="hidden items-center gap-1 sm:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-lg px-4 py-2.5 text-[15px] font-medium text-muted hover:bg-mist hover:text-ink">
              {l.label}
            </Link>
          ))}
        </nav>
        <Link href="/join" className="btn-soft">لدي رمز</Link>
      </div>
      <nav aria-label="التنقل" className="flex border-t border-line sm:hidden">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="flex-1 py-3 text-center text-sm font-medium text-muted active:bg-mist">
            {l.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="no-print mt-24 border-t border-line">
      <div className="shell flex flex-col gap-2 py-8 text-sm text-muted sm:flex-row sm:justify-between">
        <p>شرارة SPARK. أشعل البداية.</p>
        <p>بلا حسابات للمشاركين. تنتهي صلاحية كل غرفة بعد 12 ساعة من آخر نشاط.</p>
      </div>
    </footer>
  );
}

export function Page({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <main className="shell py-10 sm:py-14">{children}</main>
      <Footer />
    </>
  );
}
