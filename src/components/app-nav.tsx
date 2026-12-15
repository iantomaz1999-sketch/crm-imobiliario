"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; icon: string };

export default function AppNav({
  funnels,
  items = [],
  part,
}: {
  funnels: { id: string; name: string }[];
  items?: Item[];
  part: "side" | "bottom";
}) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const cls = (href: string) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
      active(href) ? "bg-white/10 font-semibold text-white" : "text-brand-100 hover:bg-white/5 hover:text-white"
    }`;

  if (part === "side") {
    return (
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
        <Link href="/" className={cls("/")}>
          <span aria-hidden>◧</span> Painel
        </Link>
        <p className="mt-4 px-3 text-[11px] font-semibold uppercase tracking-wider text-brand-300">Funis</p>
        {funnels.map((f) => (
          <Link key={f.id} href={`/funis/${f.id}`} className={cls(`/funis/${f.id}`)}>
            <span aria-hidden className="text-accent-300">●</span> {f.name}
          </Link>
        ))}
        <p className="mt-4 px-3 text-[11px] font-semibold uppercase tracking-wider text-brand-300">Gestão</p>
        {items.map((i) => (
          <Link key={i.href} href={i.href} className={cls(i.href)}>
            <span aria-hidden>{i.icon}</span> {i.label}
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <>
      {/* Barra inferior (celular) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-brand-800 bg-brand-900 pb-[env(safe-area-inset-bottom)] text-[11px] text-brand-100 lg:hidden">
        {[
          { href: "/", label: "Painel", icon: "◧" },
          { href: funnels[0] ? `/funis/${funnels[0].id}` : "/configuracoes/funis", label: "Funis", icon: "▦" },
          { href: "/imoveis", label: "Imóveis", icon: "⌂" },
          { href: "/tarefas", label: "Tarefas", icon: "✓" },
          { href: "/configuracoes/funis", label: "Mais", icon: "☰" },
        ].map((i) => (
          <Link
            key={i.label}
            href={i.href}
            className={`flex flex-col items-center gap-0.5 py-2 ${
              (i.label === "Funis" ? path.startsWith("/funis") : active(i.href)) ? "text-accent-300" : ""
            }`}
          >
            <span className="text-lg leading-none" aria-hidden>{i.icon}</span>
            {i.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
