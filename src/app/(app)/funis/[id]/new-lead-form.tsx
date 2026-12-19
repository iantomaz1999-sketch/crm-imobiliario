"use client";

import MoneyInput from "@/components/money-input";
import { useState } from "react";
import { createLead } from "@/app/actions/leads";
import { LEAD_SOURCES, type Profile, type Stage } from "@/lib/types";

export default function NewLeadForm({
  funnelId,
  stages,
  profiles,
}: {
  funnelId: string;
  stages: Stage[];
  profiles: Profile[];
}) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button className="btn" onClick={() => setOpen(true)} disabled={stages.length === 0}>
        + Novo lead
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/30 sm:items-center">
      <form
        action={async (fd) => {
          await createLead(fd);
          setOpen(false);
        }}
        className="max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-t-2xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-2xl sm:pb-5"
      >
        <h2 className="text-lg font-semibold">Novo lead</h2>
        <input type="hidden" name="funnel_id" value={funnelId} />
        <div>
          <label className="label">Nome *</label>
          <input className="input" name="name" required autoFocus />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Telefone / WhatsApp</label>
            <input className="input" name="phone" type="tel" />
          </div>
          <div>
            <label className="label">E-mail</label>
            <input className="input" name="email" type="email" />
          </div>
        </div>
        <div>
          <label className="label">O que procura</label>
          <input className="input" name="interest" placeholder="Ex.: apto 2 quartos no centro" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Orçamento (R$)</label>
            <MoneyInput name="budget" />
          </div>
          <div>
            <label className="label">Origem</label>
            <select className="input" name="source" defaultValue="">
              <option value="">—</option>
              {LEAD_SOURCES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Etapa</label>
            <select className="input" name="stage_id" defaultValue={stages[0]?.id}>
              {stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Responsável</label>
            <select className="input" name="assigned_to" defaultValue="">
              <option value="">Eu</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="label">Observações</label>
          <textarea className="input" name="notes" rows={3} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
            Cancelar
          </button>
          <button className="btn">Salvar</button>
        </div>
      </form>
    </div>
  );
}
