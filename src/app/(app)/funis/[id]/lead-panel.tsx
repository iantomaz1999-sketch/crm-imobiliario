"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { getLeadPanel, setTaskDone, type LeadPanelData } from "@/app/actions/leads";
import FollowupForm from "@/components/followup-form";
import CommissionForm from "@/components/commission-form";
import { brl, whatsappLink } from "@/lib/format";
import { ACTIVITY_LABELS, type Lead, type Stage } from "@/lib/types";

function fmt(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
}

/**
 * Atendimento aberto a partir do card do funil: caminho nas etapas, comissão
 * (quando a etapa pede), novo follow-up e a linha do tempo de anotações.
 */
export default function LeadPanel({
  lead,
  stages,
  kind,
  onClose,
}: {
  lead: Lead;
  stages: Stage[];
  kind: "venda" | "locacao";
  onClose: () => void;
}) {
  const [data, setData] = useState<LeadPanelData | null>(null);
  const [editCommission, setEditCommission] = useState(false);
  const [, start] = useTransition();
  const stage = stages.find((s) => s.id === lead.stage_id);

  const load = useCallback(() => {
    start(async () => setData(await getLeadPanel(lead.id)));
  }, [lead.id]);

  useEffect(() => {
    load();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [load, onClose]);

  const deal = data?.deal ?? null;
  const commission =
    deal?.commission_value ?? (deal?.value != null && deal?.commission_pct != null ? (deal.value * deal.commission_pct) / 100 : null);
  const hasCommission = deal != null && (deal.commission_pct != null || deal.commission_value != null);
  const showCommissionForm = !!stage?.asks_commission && (!hasCommission || editCommission);
  const visited = new Set(data?.items.map((a) => a.stage_id));

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal
        aria-label={`Atendimento de ${lead.name}`}
        className="flex h-full w-full max-w-lg flex-col overflow-y-auto bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sticky top-0 z-10 space-y-2 border-b border-slate-200 bg-white p-4">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-lg font-semibold">{lead.name}</h2>
              <p className="text-xs text-slate-500">
                {[lead.phone, lead.interest, lead.budget != null ? brl(lead.budget) : null].filter(Boolean).join(" · ")}
              </p>
            </div>
            <button type="button" onClick={onClose} className="text-xl leading-none text-slate-500" aria-label="Fechar">
              ✕
            </button>
          </div>
          <ol className="flex gap-1 overflow-x-auto pb-1 text-[11px]">
            {stages.map((st) => {
              const current = st.id === lead.stage_id;
              const done = !current && visited.has(st.id);
              return (
                <li
                  key={st.id}
                  className={`shrink-0 rounded-full px-2 py-0.5 ring-1 ${
                    current ? "font-semibold text-white ring-transparent" : done ? "bg-slate-100 text-slate-700 ring-slate-200" : "text-slate-400 ring-slate-200"
                  }`}
                  style={current ? { background: st.color } : undefined}
                >
                  {st.name}
                </li>
              );
            })}
          </ol>
          <div className="flex gap-2 text-xs">
            {lead.phone && (
              <a href={whatsappLink(lead.phone)} target="_blank" rel="noreferrer" className="rounded-md bg-green-50 px-2 py-1 font-medium text-green-700">
                WhatsApp
              </a>
            )}
            <Link href={`/leads/${lead.id}`} className="rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-700">
              Ficha completa
            </Link>
          </div>
        </header>

        <div className="space-y-5 p-4">
          {(stage?.asks_commission || hasCommission) && (
            <section className={`space-y-2 rounded-lg p-3 ring-1 ${hasCommission ? "bg-emerald-50 ring-emerald-200" : "bg-amber-50 ring-amber-300"}`}>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold">Comissão provisionada</h3>
                {hasCommission && !editCommission && (
                  <button type="button" onClick={() => setEditCommission(true)} className="ml-auto text-xs text-brand-700 underline">
                    Editar
                  </button>
                )}
              </div>
              {hasCommission && !editCommission && (
                <p className="text-sm">
                  <strong>{commission != null ? brl(commission) : "—"}</strong>
                  {deal?.commission_pct != null && ` (${deal.commission_pct.toLocaleString("pt-BR")}%`}
                  {deal?.commission_pct != null && deal?.value != null && ` de ${brl(deal.value)}`}
                  {deal?.commission_pct != null && ")"}
                  <span className="block text-xs text-slate-500">Aparece em &quot;Comissão provisionada&quot; na tela de Negócios.</span>
                </p>
              )}
              {showCommissionForm && data && (
                <CommissionForm
                  leadId={lead.id}
                  kind={kind}
                  value={deal?.value ?? null}
                  pct={deal?.commission_pct ?? (deal?.commission_value != null ? null : kind === "locacao" ? 100 : 6)}
                  fixed={deal?.commission_value ?? null}
                  onDone={() => {
                    setEditCommission(false);
                    load();
                  }}
                  onSkip={editCommission ? () => setEditCommission(false) : undefined}
                />
              )}
            </section>
          )}

          <section className="space-y-2">
            <h3 className="text-sm font-semibold">Novo follow-up</h3>
            <FollowupForm leadId={lead.id} compact onDone={load} />
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold">Andamentos e anotações</h3>
            {!data && <p className="text-sm text-slate-500">Carregando...</p>}
            {data?.items.length === 0 && <p className="text-sm text-slate-500">Nada registrado ainda.</p>}
            <ul className="space-y-3">
              {data?.items.map((a) => {
                const st = stages.find((s) => s.id === a.stage_id);
                return (
                  <li key={a.id} className="flex gap-2 text-sm">
                    {a.type === "tarefa" ? (
                      <button
                        type="button"
                        aria-label={a.done ? "Reabrir tarefa" : "Concluir tarefa"}
                        onClick={() =>
                          start(async () => {
                            await setTaskDone(a.id, !a.done);
                            load();
                          })
                        }
                        className={`mt-0.5 h-4 w-4 shrink-0 rounded border ${a.done ? "border-green-600 bg-green-600" : "border-slate-400"}`}
                      />
                    ) : (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: st?.color ?? "#94a3b8" }} />
                    )}
                    <div className={`min-w-0 ${a.done && a.type === "tarefa" ? "text-slate-400 line-through" : ""}`}>
                      <p className={`whitespace-pre-wrap break-words ${a.type === "mudanca_etapa" ? "text-slate-500" : ""}`}>
                        <span className="font-medium">{ACTIVITY_LABELS[a.type]}:</span> {a.content}
                      </p>
                      <p className="text-xs text-slate-500">
                        {fmt(a.created_at)}
                        {a.due_at && ` · para ${fmt(a.due_at)}`}
                        {st && ` · ${st.name}`}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </aside>
    </div>
  );
}
