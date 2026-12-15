"use client";

import { useActionState } from "react";
import { submitPublicLead } from "@/app/actions/public-lead";

export default function LeadForm({ code }: { code: string }) {
  const [state, action, pending] = useActionState(submitPublicLead, undefined);
  if (state?.ok) {
    return (
      <p className="rounded-xl bg-accent-50 p-3 text-sm text-brand-900">
        Recebi seu contato! Vou te chamar no WhatsApp em breve.
      </p>
    );
  }
  return (
    <form action={action} className="space-y-2 border-t border-slate-100 pt-4">
      <p className="text-sm font-medium text-brand-900">Prefere que eu te chame?</p>
      <input type="hidden" name="code" value={code} />
      <input name="site" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <input className="input" name="name" placeholder="Seu nome" required maxLength={120} />
      <input className="input" name="phone" placeholder="WhatsApp com DDD" inputMode="tel" required maxLength={30} />
      <textarea className="input" name="message" rows={2} placeholder="Mensagem (opcional)" maxLength={2000} />
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
      <button className="btn-accent w-full" disabled={pending}>
        {pending ? "Enviando..." : "Quero ser chamado"}
      </button>
    </form>
  );
}
