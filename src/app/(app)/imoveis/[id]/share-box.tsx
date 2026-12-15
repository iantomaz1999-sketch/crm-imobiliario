"use client";

import { useState } from "react";
import type { Property } from "@/lib/types";

export default function ShareBox({ property }: { property: Property }) {
  const [copied, setCopied] = useState(false);
  const isPublic = property.status === "ativo" || property.status === "reservado";
  const url = typeof window === "undefined" ? `/imovel/${property.slug}` : `${window.location.origin}/imovel/${property.slug}`;

  if (!isPublic) {
    return (
      <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600">
        A página pública aparece quando a situação do imóvel for <strong>Ativo</strong>.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 text-sm ring-1 ring-slate-200">
      <span className="text-slate-500">Página pública:</span>
      <a href={`/imovel/${property.slug}`} target="_blank" className="truncate text-blue-700 underline">
        /imovel/{property.slug}
      </a>
      <button
        type="button"
        className="btn-ghost ml-auto"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? "Copiado!" : "Copiar link"}
      </button>
      <a
        className="btn-ghost"
        target="_blank"
        rel="noreferrer"
        href={`https://wa.me/?text=${encodeURIComponent(`${property.title}\n${url}`)}`}
      >
        Enviar no WhatsApp
      </a>
    </div>
  );
}
