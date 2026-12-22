"use client";

import { useOptimistic, useState, useTransition } from "react";
import { moveLead, type MoveResult } from "@/app/actions/leads";
import { ACTIVITY_LABELS, type ActivityType, type Funnel, type Lead, type Profile, type Stage } from "@/lib/types";
import LeadPanel from "./lead-panel";
import QuickNote from "./quick-note";
import CommissionForm from "@/components/commission-form";
import { brl as formatMoney, whatsappLink } from "@/lib/format";

export type CardFollowup = {
  last: { type: ActivityType; content: string; created_at: string } | null;
  next: string | null;
};

function shortDate(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/30 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center gap-2">
          <h2 className="font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="ml-auto text-slate-500" aria-label="Fechar">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function daysSince(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}


export default function Board({
  stages,
  leads,
  profiles,
  funnels,
  allStages,
  followups,
  kind,
}: {
  stages: Stage[];
  leads: Lead[];
  profiles: Profile[];
  funnels: Pick<Funnel, "id" | "name">[];
  allStages: Pick<Stage, "id" | "funnel_id" | "name">[];
  followups: Record<string, CardFollowup>;
  kind: "venda" | "locacao";
}) {
  const [, startTransition] = useTransition();
  const [optimisticLeads, applyMove] = useOptimistic(
    leads,
    (state, move: { leadId: string; stageId: string }) =>
      state.map((l) => (l.id === move.leadId ? { ...l, stage_id: move.stageId } : l)),
  );
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedNotes, setExpandedNotes] = useState<Set<string>>(new Set());
  const openLead = optimisticLeads.find((l) => l.id === openId) ?? null;
  const [commission, setCommission] = useState<{ lead: Lead; stageName: string; info: MoveResult } | null>(null);
  const names = new Map(profiles.map((p) => [p.id, p.full_name]));

  function move(leadId: string, stageId: string) {
    setError(null);
    const lead = leads.find((l) => l.id === leadId);
    if (!lead || lead.stage_id === stageId) return;
    startTransition(async () => {
      applyMove({ leadId, stageId });
      try {
        const info = await moveLead(leadId, stageId);
        if (info.askCommission && stages.some((st) => st.id === stageId)) {
          // Abre o atendimento já com o campo de comissão
          setOpenId(leadId);
        } else if (info.askCommission) {
          const stageName = allStages.find((s) => s.id === stageId)?.name ?? "negociação";
          setCommission({ lead, stageName, info });
        }
      } catch {
        setError("Não foi possível mover o lead. Tente de novo.");
      }
    });
  }

  return (
    <>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="-mx-4 flex flex-1 snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4">
        {stages.map((stage) => {
          const items = optimisticLeads.filter((l) => l.stage_id === stage.id);
          return (
            <section
              key={stage.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(stage.id);
              }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(null);
                const leadId = e.dataTransfer.getData("text/lead-id");
                if (leadId) move(leadId, stage.id);
              }}
              className={`flex w-[85vw] max-w-72 shrink-0 snap-start flex-col rounded-xl bg-slate-100 sm:w-72 ${
                dragOver === stage.id ? "ring-2 ring-slate-400" : ""
              }`}
            >
              <header className="flex items-center gap-2 px-3 py-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: stage.color }} />
                <h2 className="text-sm font-semibold">{stage.name}</h2>
                <span className="ml-auto text-xs text-slate-500">{items.length}</span>
              </header>
              <div className="flex flex-1 flex-col gap-2 px-2 pb-2">
                {items.map((lead) => {
                  const idle = daysSince(lead.updated_at);
                  return (
                    <article
                      key={lead.id}
                      draggable={editingId !== lead.id}
                      onDragStart={(e) => e.dataTransfer.setData("text/lead-id", lead.id)}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest("a, button, select, form, [data-no-open]")) return;
                        setOpenId(lead.id);
                      }}
                      title="Clique para abrir o atendimento"
                      className="cursor-pointer rounded-lg bg-white p-3 text-sm shadow-sm ring-1 ring-slate-200 transition hover:ring-brand-300 active:cursor-grabbing"
                    >
                      <button type="button" onClick={() => setOpenId(lead.id)} className="text-left font-medium hover:underline">
                        {lead.name}
                      </button>
                      {lead.interest && (
                        <p className="mt-0.5 line-clamp-2 text-slate-600">{lead.interest}</p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        {lead.budget != null && <span>{formatMoney(lead.budget)}</span>}
                        {lead.source && <span>· {lead.source}</span>}
                        {lead.assigned_to && names.get(lead.assigned_to) && (
                          <span>· {names.get(lead.assigned_to)}</span>
                        )}
                        <span className={idle >= 3 && stage.kind === "open" ? "text-amber-600" : ""}>
                          · {idle === 0 ? "hoje" : `${idle}d sem ação`}
                        </span>
                      </div>
                      {(() => {
                        const f = followups[lead.id];
                        if (!f?.last && !f?.next) return null;
                        const late = f.next && new Date(f.next).getTime() < Date.now();
                        const full = expandedNotes.has(lead.id);
                        return (
                          <div
                            data-no-open
                            role="button"
                            tabIndex={0}
                            title={full ? "Clique para recolher" : "Clique para ver a anotação inteira"}
                            onClick={() =>
                              setExpandedNotes((prev) => {
                                const next = new Set(prev);
                                if (next.has(lead.id)) next.delete(lead.id);
                                else next.add(lead.id);
                                return next;
                              })
                            }
                            className="mt-2 cursor-pointer space-y-0.5 rounded-md bg-slate-50 px-2 py-1 text-xs text-slate-600 hover:bg-slate-100"
                          >
                            {f.last && (
                              <p className={full ? "whitespace-pre-wrap" : "line-clamp-2"}>
                                <span className="font-medium">{ACTIVITY_LABELS[f.last.type]} {shortDate(f.last.created_at)}:</span> {f.last.content}
                              </p>
                            )}
                            {f.next && (
                              <p className={late ? "font-medium text-red-600" : "text-brand-700"}>
                                Próximo contato: {shortDate(f.next)}
                              </p>
                            )}
                          </div>
                        );
                      })()}
                      <QuickNote leadId={lead.id} onEditingChange={(v) => setEditingId(v ? lead.id : null)} />
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setOpenId(lead.id)}
                          className="rounded-md bg-brand-50 px-2 py-1 text-xs font-medium text-brand-700"
                        >
                          Histórico
                        </button>
                        {lead.phone && (
                          <a
                            href={whatsappLink(lead.phone)}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-md bg-green-50 px-2 py-1 text-xs font-medium text-green-700"
                          >
                            WhatsApp
                          </a>
                        )}
                        <select
                          aria-label="Mover para etapa"
                          value={lead.stage_id}
                          onChange={(e) => move(lead.id, e.target.value)}
                          className="ml-auto min-w-0 max-w-36 flex-1 text-ellipsis rounded-md border border-slate-200 bg-white px-1 py-1 text-xs"
                        >
                          {funnels.map((f) => (
                            <optgroup key={f.id} label={f.name}>
                              {allStages
                                .filter((s) => s.funnel_id === f.id)
                                .map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name}
                                  </option>
                                ))}
                            </optgroup>
                          ))}
                        </select>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      {openLead && stages.some((st) => st.id === openLead.stage_id) && (
        <LeadPanel key={openLead.id} lead={openLead} stages={stages} kind={kind} onClose={() => setOpenId(null)} />
      )}
      {commission && (
        <Modal title={`Comissão · ${commission.lead.name}`} onClose={() => setCommission(null)}>
          <p className="mb-3 text-sm text-slate-600">
            O lead entrou em <strong>{commission.stageName}</strong>. Informe a comissão deste negócio. Dá para editar depois no lead ou em Negócios.
          </p>
          <CommissionForm
            leadId={commission.lead.id}
            kind={commission.info.kind}
            value={commission.info.suggestedValue}
            pct={commission.info.suggestedPct}
            onDone={() => setCommission(null)}
            onSkip={() => setCommission(null)}
          />
        </Modal>
      )}
    </>
  );
}
