"use client";

import { useState, useTransition } from "react";
import { saveCommission } from "@/app/actions/crm";
import { parseMoney } from "@/lib/format";

function brl(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/**
 * Campo de comissão do negócio. Aparece quando o lead entra em negociação e
 * pode ser editado depois. Aceita % sobre o valor ou um valor fixo em R$.
 */
export default function CommissionForm({
  leadId,
  kind,
  value,
  pct,
  fixed,
  onDone,
  onSkip,
}: {
  leadId: string;
  kind: "venda" | "locacao";
  value: number | null;
  pct: number | null;
  fixed?: number | null;
  onDone?: () => void;
  onSkip?: () => void;
}) {
  const [mode, setMode] = useState<"pct" | "valor">(fixed != null && pct == null ? "valor" : "pct");
  const [v, setV] = useState(value != null ? String(value).replace(".", ",") : "");
  const [p, setP] = useState(pct != null ? String(pct).replace(".", ",") : "");
  const [f, setF] = useState(fixed != null ? String(fixed).replace(".", ",") : "");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const nv = parseMoney(v);
  const np = parseMoney(p);
  const calc = mode === "pct" ? (nv != null && np != null ? (nv * np) / 100 : null) : parseMoney(f);

  return (
    <form
      action={(fd) =>
        start(async () => {
          setError(null);
          try {
            await saveCommission(fd);
            onDone?.();
          } catch {
            setError("Não foi possível salvar a comissão. Tente de novo.");
          }
        })
      }
      className="space-y-3"
    >
      <input type="hidden" name="lead_id" value={leadId} />
      <div>
        <label className="label">{kind === "locacao" ? "Aluguel mensal (R$)" : "Valor do negócio (R$)"}</label>
        <input className="input" name="value" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} placeholder="Ex.: 450.000" />
      </div>
      <div className="flex gap-1 text-xs">
        <button type="button" onClick={() => setMode("pct")} className={`rounded-full px-3 py-1 ring-1 ${mode === "pct" ? "bg-brand-700 text-white ring-brand-700" : "ring-slate-300"}`}>
          Em %
        </button>
        <button type="button" onClick={() => setMode("valor")} className={`rounded-full px-3 py-1 ring-1 ${mode === "valor" ? "bg-brand-700 text-white ring-brand-700" : "ring-slate-300"}`}>
          Valor fixo (R$)
        </button>
      </div>
      {mode === "pct" ? (
        <div>
          <label className="label">Comissão (%)</label>
          <input className="input" name="commission_pct" inputMode="decimal" value={p} onChange={(e) => setP(e.target.value)} required />
        </div>
      ) : (
        <div>
          <label className="label">Comissão (R$)</label>
          <input className="input" name="commission_value" inputMode="decimal" value={f} onChange={(e) => setF(e.target.value)} required />
        </div>
      )}
      <p className="text-sm">
        Comissão prevista: <strong>{calc != null ? brl(calc) : "—"}</strong>
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button className="btn" disabled={pending}>{pending ? "Salvando..." : "Salvar comissão"}</button>
        {onSkip && (
          <button type="button" className="btn-ghost" onClick={onSkip}>
            Depois
          </button>
        )}
      </div>
    </form>
  );
}
