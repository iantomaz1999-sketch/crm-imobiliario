"use client";

import { useRef, useState, useTransition } from "react";
import { addFollowup } from "@/app/actions/leads";
import { ACTIVITY_LABELS, FOLLOWUP_TYPES } from "@/lib/types";

/**
 * Caixa de mensagem dentro do card do funil para registrar anotações e follow-ups
 * sem sair do quadro. Fica numa linha só e se expande ao clicar.
 */
export default function QuickNote({ leadId, onEditingChange }: { leadId: string; onEditingChange?: (editing: boolean) => void }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [showNext, setShowNext] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function expand(v: boolean) {
    setOpen(v);
    onEditingChange?.(v);
  }

  function close() {
    setText("");
    setShowNext(false);
    setError(null);
    formRef.current?.reset();
    expand(false);
  }

  return (
    <form
      ref={formRef}
      onClick={(e) => e.stopPropagation()}
      action={(fd) =>
        start(async () => {
          setError(null);
          try {
            await addFollowup(fd);
            close();
            setSaved(true);
            setTimeout(() => setSaved(false), 2500);
          } catch {
            setError("Não foi possível salvar. Tente de novo.");
          }
        })
      }
      className="mt-2"
    >
      <input type="hidden" name="lead_id" value={leadId} />
      <div
        className={`rounded-2xl bg-slate-50 ring-1 transition ${open ? "ring-brand-300" : "ring-slate-200 hover:ring-brand-200"}`}
      >
        <textarea
          name="content"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => !open && expand(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && text.trim()) formRef.current?.requestSubmit();
          }}
          rows={open ? 4 : 1}
          placeholder={open ? "Como foi o contato? O que o cliente disse, o que ficou combinado..." : "Escreva uma anotação ou follow-up..."}
          aria-label="Anotação ou follow-up"
          className="block w-full resize-none bg-transparent px-3 py-2 text-xs outline-none placeholder:text-slate-400"
          required
        />
        {open && (
          <div className="space-y-2 border-t border-slate-200 px-2 py-2">
            <div className="flex flex-wrap gap-1">
              {FOLLOWUP_TYPES.map((t) => (
                <label key={t} className="cursor-pointer">
                  <input type="radio" name="type" value={t} defaultChecked={t === "nota"} className="peer sr-only" />
                  <span className="inline-block rounded-full px-2 py-0.5 text-[11px] ring-1 ring-slate-300 peer-checked:bg-brand-700 peer-checked:text-white peer-checked:ring-brand-700">
                    {ACTIVITY_LABELS[t]}
                  </span>
                </label>
              ))}
            </div>
            <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
              <input type="checkbox" checked={showNext} onChange={(e) => setShowNext(e.target.checked)} />
              Agendar próximo contato
            </label>
            {showNext && (
              <div className="space-y-1">
                <input className="input text-xs" name="next_at" type="datetime-local" required aria-label="Data do próximo contato" />
                <input className="input text-xs" name="next_note" placeholder="O que fazer (ex.: ligar sobre a proposta)" />
              </div>
            )}
            {error && <p className="text-[11px] text-red-600">{error}</p>}
            <div className="flex items-center gap-2">
              <button type="button" onClick={close} className="text-[11px] text-slate-500 hover:underline">
                Cancelar
              </button>
              <button
                className="ml-auto rounded-full bg-brand-700 px-3 py-1 text-[11px] font-medium text-white disabled:opacity-50"
                disabled={pending || !text.trim()}
              >
                {pending ? "Salvando..." : "Enviar"}
              </button>
            </div>
          </div>
        )}
      </div>
      {saved && <p className="mt-1 text-[11px] text-green-700">Registrado no histórico do lead.</p>}
    </form>
  );
}
