"use client";

import { useActionState, useState } from "react";
import { generateAiListing } from "@/app/actions/ai-listing";

function Copy({ label, text }: { label: string; text: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="space-y-1">
      <div className="flex items-center">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
        <button
          type="button"
          className="ml-auto text-xs text-brand-600 hover:underline"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          }}
        >
          {done ? "Copiado ✓" : "Copiar"}
        </button>
      </div>
      <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm">{text}</p>
    </div>
  );
}

export default function AiForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(generateAiListing, undefined);
  const r = state?.result;
  return (
    <div className="space-y-4">
      <form action={action} className="space-y-2 rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <input type="hidden" name="id" value={id} />
        <label className="label">Algum pedido para este anúncio? (opcional)</label>
        <input className="input" name="extra" placeholder="Ex.: destacar que fica perto do Shopping Iguatemi" maxLength={1000} />
        <button className="btn-accent" disabled={pending}>
          {pending ? "Escrevendo... (até 1 minuto)" : r ? "Gerar outra versão" : "Gerar anúncios"}
        </button>
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      </form>
      {r && (
        <div className="space-y-4">
          <section className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="font-semibold">Portais (ZAP, Viva Real, OLX) e site</h2>
            <Copy label="Título" text={r.portal_titulo} />
            <Copy label="Descrição" text={r.portal_descricao} />
          </section>
          <section className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="font-semibold">Instagram</h2>
            <Copy label="Legenda" text={r.instagram_legenda} />
          </section>
          <section className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="font-semibold">Marketplace do Facebook</h2>
            <Copy label="Título" text={r.marketplace_titulo} />
            <Copy label="Descrição" text={r.marketplace_descricao} />
          </section>
          <p className="text-xs text-slate-500">
            Confira os dados antes de publicar. Para usar o texto do portal no imóvel, copie e cole na ficha (título e descrição).
          </p>
        </div>
      )}
    </div>
  );
}
