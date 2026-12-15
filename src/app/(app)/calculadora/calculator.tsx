"use client";

import { useState } from "react";
import { simulate } from "@/lib/finance";
import { parseMoney } from "@/lib/format";

const money = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 2 });

export default function Calculator({ initialPrice, title }: { initialPrice: number | null; title: string | null }) {
  const [price, setPrice] = useState(initialPrice ? String(initialPrice) : "");
  const [downPct, setDownPct] = useState("20");
  const [rate, setRate] = useState("11,5");
  const [years, setYears] = useState("30");
  const [system, setSystem] = useState<"sac" | "price">("sac");

  const p = parseMoney(price) ?? 0;
  const down = (p * (parseMoney(downPct) ?? 0)) / 100;
  const months = Math.round((parseMoney(years) ?? 0) * 12);
  const r = simulate({ price: p, down, annualRate: parseMoney(rate) ?? 0, months, system });

  const share = r
    ? [
        `Simulação de financiamento${title ? ` – ${title}` : ""}`,
        `Valor do imóvel: ${money(p)}`,
        `Entrada (${downPct}%): ${money(down)}`,
        `Valor financiado: ${money(r.financed)}`,
        `Prazo: ${years} anos · juros de ${rate}% ao ano · tabela ${system === "sac" ? "SAC" : "Price"}`,
        system === "sac"
          ? `Primeira parcela: ${money(r.first)} (diminui até ${money(r.last)})`
          : `Parcela fixa: ${money(r.first)}`,
        `Renda familiar sugerida: ${money(r.minIncome)}`,
        "Valores aproximados, sem seguros e taxas do banco. A aprovação depende da análise de crédito.",
      ].join("\n")
    : "";

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <div>
          <label className="label">Valor do imóvel (R$)</label>
          <input className="input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="450.000" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Entrada (%)</label>
            <input className="input" inputMode="decimal" value={downPct} onChange={(e) => setDownPct(e.target.value)} />
            <p className="mt-1 text-xs text-slate-500">{money(down)}</p>
          </div>
          <div>
            <label className="label">Juros (% ao ano)</label>
            <input className="input" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
          </div>
          <div>
            <label className="label">Prazo (anos)</label>
            <input className="input" inputMode="numeric" value={years} onChange={(e) => setYears(e.target.value)} />
          </div>
          <div>
            <label className="label">Tabela</label>
            <select className="input" value={system} onChange={(e) => setSystem(e.target.value as "sac" | "price")}>
              <option value="sac">SAC (parcela cai)</option>
              <option value="price">Price (parcela fixa)</option>
            </select>
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Confira a taxa atual no banco do cliente. A simulação não inclui seguros (MIP e DFI) nem a taxa de administração.
        </p>
      </div>

      <div className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
        {r ? (
          <>
            <div>
              <p className="text-sm text-slate-600">{system === "sac" ? "Primeira parcela" : "Parcela fixa"}</p>
              <p className="text-3xl font-semibold text-brand-800">{money(r.first)}</p>
              {system === "sac" && <p className="text-sm text-slate-600">diminui todo mês até {money(r.last)}</p>}
            </div>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt className="text-slate-600">Valor financiado</dt>
              <dd className="text-right font-medium">{money(r.financed)}</dd>
              <dt className="text-slate-600">Juros ao mês</dt>
              <dd className="text-right font-medium">{(r.monthlyRate * 100).toFixed(4).replace(".", ",")}%</dd>
              <dt className="text-slate-600">Total de juros</dt>
              <dd className="text-right font-medium">{money(r.interest)}</dd>
              <dt className="text-slate-600">Total pago ao banco</dt>
              <dd className="text-right font-medium">{money(r.total)}</dd>
              <dt className="text-slate-600">Renda familiar sugerida</dt>
              <dd className="text-right font-medium">{money(r.minIncome)}</dd>
            </dl>
            <p className="text-xs text-slate-500">A renda sugerida considera a parcela em até 30% da renda, como os bancos costumam exigir.</p>
            <a className="btn w-full justify-center" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(share)}`}>
              Enviar simulação no WhatsApp
            </a>
          </>
        ) : (
          <p className="text-sm text-slate-500">Preencha o valor do imóvel para ver a parcela.</p>
        )}
      </div>
    </div>
  );
}
