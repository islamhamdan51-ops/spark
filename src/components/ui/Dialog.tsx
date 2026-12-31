"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** Native <dialog>: focus trap, Escape and backdrop come from the browser. */
export function Dialog({ open, onClose, title, children, wide }: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className={`m-auto max-h-[88dvh] w-[calc(100%-2rem)] ${wide ? "max-w-2xl" : "max-w-lg"} overflow-hidden rounded-card bg-surface p-0 text-ink shadow-2xl backdrop:bg-night/50 open:animate-rise`}
    >
      {open && (
        <div className="flex max-h-[88dvh] flex-col">
          <div className="flex items-center justify-between gap-4 px-6 pb-2 pt-5">
            <h2 className="text-xl font-bold">{title}</h2>
            <button onClick={onClose} className="icon-btn -me-2" aria-label="إغلاق"><X className="h-5 w-5" /></button>
          </div>
          <div className="overflow-y-auto px-6 pb-6">{children}</div>
        </div>
      )}
    </dialog>
  );
}
