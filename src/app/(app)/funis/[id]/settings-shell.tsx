"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useFormStatus } from "react-dom";

/** Painel lateral dos ajustes do funil. Fica aberto enquanto o endereço tiver ?config=. */
export default function SettingsShell({
  title,
  closeHref,
  tabs,
  children,
}: {
  title: string;
  closeHref: string;
  tabs: { href: string; label: string; active: boolean }[];
  children: React.ReactNode;
}) {
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && router.push(closeHref, { scroll: false });
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, closeHref]);

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onClick={() => router.push(closeHref, { scroll: false })}>
      <aside
        role="dialog"
        aria-modal
        aria-label={title}
        className="flex h-full w-full max-w-xl flex-col overflow-y-auto bg-slate-50 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sticky top-0 z-10 space-y-3 border-b border-slate-200 bg-white p-4 pt-[calc(1rem+env(safe-area-inset-top))]">
          <div className="flex items-start gap-2">
            <h2 className="min-w-0 flex-1 truncate text-lg font-semibold">{title}</h2>
            <Link href={closeHref} scroll={false} className="px-1 text-xl leading-none text-slate-500" aria-label="Fechar">
              ✕
            </Link>
          </div>
          <nav className="flex gap-1">
            {tabs.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                scroll={false}
                aria-current={t.active ? "page" : undefined}
                className={`rounded-full px-3 py-1 text-sm ${t.active ? "bg-brand-700 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}
              >
                {t.label}
              </Link>
            ))}
          </nav>
        </header>
        <div className="space-y-4 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">{children}</div>
      </aside>
    </div>
  );
}

/** Botão de envio que mostra "Salvando..." enquanto a ação roda. */
export function SaveButton({ className = "btn", children }: { className?: string; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending}>
      {pending ? "Salvando..." : children}
    </button>
  );
}
