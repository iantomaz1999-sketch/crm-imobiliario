"use client";

import { useRef, useState, useTransition } from "react";
import { addFollowup } from "@/app/actions/leads";
import { ACTIVITY_LABELS, FOLLOWUP_TYPES } from "@/lib/types";

/** Formulário de follow-up: o que aconteceu no atendimento e, se quiser, o próximo contato. */
export default function FollowupForm({ leadId, onDone, compact = false }: { leadId: string; onDone?: () => void; compact?: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showNext, setShowNext] = useState(false);

  return (
    <form
      ref={formRef}
      action={(fd) =>
        start(async () => {
          setError(null);
          try {
            await addFollowup(fd);
            formRef.current?.reset();
            setShowNext(false);
            onDone?.();
          } catch {
            setError("Não foi possível salvar. Tente de novo.");
          }
        })
      }
      className="space-y-2"
    >
      <input type="hidden" name="lead_id" value={leadId} />
      <div className="flex flex-wrap gap-1">
        {FOLLOWUP_TYPES.map((t, i) => (
          <label key={t} className="cursor-pointer">
            <input type="radio" name="type" value={t} defaultChecked={i === 0} className="peer sr-only" />
            <span className="inline-block rounded-full px-2.5 py-1 text-xs ring-1 ring-slate-300 peer-checked:bg-brand-700 peer-checked:text-white peer-checked:ring-brand-700">
              {ACTIVITY_LABELS[t]}
            </span>
          </label>
        ))}
      </div>
      <textarea
        className="input"
        name="content"
        rows={compact ? 2 : 3}
        placeholder="Como foi o contato? O que o cliente disse, o que ficou combinado..."
        required
      />
      <div>
        <label className="label">Quando aconteceu (em branco = agora)</label>
        <input className="input" name="happened_at" type="datetime-local" />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={showNext} onChange={(e) => setShowNext(e.target.checked)} />
        Agendar próximo contato (lembrete no painel e em Tarefas)
      </label>
      {showNext && (
        <div className="grid gap-2 sm:grid-cols-2">
          <input className="input" name="next_at" type="datetime-local" required aria-label="Data do próximo contato" />
          <input className="input" name="next_note" placeholder="O que fazer (ex.: ligar para saber da proposta)" />
        </div>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className="btn" disabled={pending}>
        {pending ? "Salvando..." : "Registrar follow-up"}
      </button>
    </form>
  );
}
