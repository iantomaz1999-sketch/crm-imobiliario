"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { moveLead } from "@/app/actions/leads";
import type { Lead, Profile, Stage } from "@/lib/types";

function daysSince(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

function formatMoney(n: number | null) {
  if (n == null) return null;
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

function whatsappLink(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length <= 11 ? `55${digits}` : digits}`;
}

export default function Board({
  stages,
  leads,
  profiles,
}: {
  stages: Stage[];
  leads: Lead[];
  profiles: Profile[];
}) {
  const [, startTransition] = useTransition();
  const [optimisticLeads, applyMove] = useOptimistic(
    leads,
    (state, move: { leadId: string; stageId: string }) =>
      state.map((l) => (l.id === move.leadId ? { ...l, stage_id: move.stageId } : l)),
  );
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const names = new Map(profiles.map((p) => [p.id, p.full_name]));

  function move(leadId: string, stageId: string) {
    setError(null);
    startTransition(async () => {
      applyMove({ leadId, stageId });
      try {
        await moveLead(leadId, stageId);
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
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("text/lead-id", lead.id)}
                      className="cursor-grab rounded-lg bg-white p-3 text-sm shadow-sm ring-1 ring-slate-200 active:cursor-grabbing"
                    >
                      <Link href={`/leads/${lead.id}`} className="font-medium hover:underline">
                        {lead.name}
                      </Link>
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
                      <div className="mt-2 flex items-center gap-2">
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
                          className="ml-auto max-w-36 rounded-md border border-slate-200 bg-white px-1 py-1 text-xs"
                        >
                          {stages.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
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
    </>
  );
}
