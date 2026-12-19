import { moneyInputValue } from "@/lib/format";
import MoneyInput from "@/components/money-input";
import Link from "next/link";
import { applyValueToProperty, issueAppraisal, saveAppraisalParams } from "@/app/actions/appraisals";
import PtamMemory from "@/components/ptam-memory";
import type { Result } from "@/lib/ptam/calc";
import { money2, nf } from "@/lib/ptam/format";
import {
  AGE_LABELS,
  METHOD_LABELS,
  SANITIZE_LABELS,
  lifeOf,
  subjectAge,
  subjectArea,
  type Appraisal,
  type AppraisalComparable,
} from "@/lib/ptam/model";
import { CUB_STANDARDS } from "@/lib/ptam/tables";

function Box({ label, value, sub, tone = "bg-slate-50" }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className={`rounded-lg p-3 ${tone}`}>
      <p className="text-xs text-slate-600">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

const FUND_ITEMS = [
  "Caracterização do avaliando",
  "Quantidade de dados utilizados",
  "Identificação dos dados",
  "Intervalo do conjunto de fatores",
];

export default function CalcTab({
  appraisal: a,
  comps,
  result: r,
  hasProperty,
}: {
  appraisal: Appraisal;
  comps: AppraisalComparable[];
  result: Result;
  hasProperty: boolean;
}) {
  const area = subjectArea(a);
  const rent = a.purpose === "locacao";
  return (
    <div className="space-y-4">
      <form action={saveAppraisalParams} className="card grid gap-3 p-4 text-sm sm:grid-cols-3">
        <input type="hidden" name="id" value={a.id} />
        <h2 className="font-semibold sm:col-span-3">Parâmetros</h2>
        <div className="sm:col-span-3">
          <label className="label">Procedimento</label>
          <select className="input" name="method" defaultValue={a.method}>
            {Object.entries(METHOD_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Desconto de oferta (%)</label>
          <input className="input" name="offer_discount" inputMode="decimal" defaultValue={a.offer_discount} />
          <p className="mt-1 text-xs text-slate-500">só nos anúncios; em geral 5% a 10%, justificar no item 3.7</p>
        </div>
        <div>
          <label className="label">Idade e conservação</label>
          <select className="input" name="age_criterion" defaultValue={a.age_criterion}>
            {Object.entries(AGE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Saneamento</label>
          <select className="input" name="sanitize" defaultValue={a.sanitize}>
            {Object.entries(SANITIZE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">CUB/m² (R$, sem desoneração)</label>
          <input className="input" name="cub_value" inputMode="decimal" defaultValue={a.cub_value ?? ""} />
          <p className="mt-1 text-xs text-slate-500">
            Sinduscon-SP:{" "}
            <a href="https://sindusconsp.com.br/cub/" target="_blank" className="underline">sindusconsp.com.br/cub</a>
          </p>
        </div>
        <div>
          <label className="label">Projeto-padrão do CUB</label>
          <select className="input" name="cub_standard" defaultValue={a.cub_standard ?? ""}>
            <option value="">—</option>
            {CUB_STANDARDS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Mês do CUB</label>
          <input className="input" name="cub_month" placeholder="11/2026" defaultValue={a.cub_month ?? ""} />
        </div>
        <div>
          <label className="label">Caracterização do avaliando</label>
          <select className="input" name="fund_item1" defaultValue={a.fund_item1}>
            <option value="3">Completa quanto a todos os fatores analisados (3)</option>
            <option value="2">Completa quanto aos fatores utilizados (2)</option>
            <option value="1">Adoção de situação paradigma (1)</option>
          </select>
        </div>
        <div>
          <label className="label">Identificação dos dados</label>
          <select className="input" name="fund_item3" defaultValue={a.fund_item3}>
            <option value="3">Todas as características analisadas, com foto (3)</option>
            <option value="2">Características dos fatores utilizados (2)</option>
            <option value="1">Mínima, dos fatores utilizados (1)</option>
          </select>
        </div>
        <div>
          <label className="label">Valor adotado (R$)</label>
          <MoneyInput name="adopted_value" defaultValue={a.adopted_value} placeholder={r.suggested ? moneyInputValue(r.suggested) : "0,00"} />
          <p className="mt-1 text-xs text-slate-500">vazio = arredondamento sugerido (abaixo de 0,5%)</p>
        </div>
        <div className="sm:col-span-3">
          <button className="btn">Salvar e recalcular</button>
        </div>
      </form>

      <section className="card space-y-1 p-4 text-sm">
        <h2 className="font-semibold">Avaliando</h2>
        <p>
          Área usada: <strong>{area ? `${nf(area)} m²` : "falta informar"}</strong>
          {a.method === "direto" && (
            <>
              {" · "}Idade: <strong>{subjectAge(a.data) ?? "—"}</strong> anos · Conservação: <strong>{String(a.data.conservacao_heidecke ?? "—")}</strong>
              {" · "}Vida útil: <strong>{lifeOf(a)}</strong> anos
            </>
          )}
          {" · "}
          <Link href="?aba=dados" className="underline">corrigir na aba Dados</Link>
        </p>
      </section>

      {r.alerts.length > 0 && (
        <ul className="list-disc space-y-1 rounded-lg bg-amber-50 p-3 pl-8 text-sm text-amber-900 ring-1 ring-amber-200">
          {r.alerts.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      )}

      {comps.length > 0 && (
        <section className="card overflow-x-auto p-4">
          <h2 className="mb-2 font-semibold">Memória de cálculo</h2>
          <PtamMemory result={r} landFromBuilt={a.method === "terreno_de_edificados"} />
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-4">
        <Box label="Média saneada (R$/m²)" value={nf(r.mean)} sub={`${r.nUsed} de ${r.nTotal} dados`} />
        <Box label="Desvio-padrão / CV" value={nf(r.sd)} sub={r.cv != null ? `CV ${nf(r.cv, 1)}%` : undefined} />
        <Box
          label="IC 80% (R$/m²)"
          value={r.ic80 ? `${nf(r.ic80.min)} a ${nf(r.ic80.max)}` : "—"}
          sub={r.ic80 ? `amplitude ${nf(r.ic80.amplitude, 1)}%` : undefined}
        />
        <Box label="Graus (NBR 14653-2)" value={`F ${r.fund.grade} · P ${r.precision}`} sub={`fundamentação ${r.fund.points} pontos`} />
      </section>

      {r.construction && (
        <p className="card p-3 text-sm">
          Terreno: {money2(r.landValue)} + construção {nf(Number(a.data.area_construida), 2)} m² × CUB {money2(a.cub_value)} ={" "}
          {money2(r.construction.newCost)}, depreciada pela linha {r.construction.row} (K {nf(r.construction.k)}%) ={" "}
          <strong>{money2(r.construction.depreciated)}</strong>
        </p>
      )}

      <section className="grid gap-3 sm:grid-cols-3">
        <Box label="Valor calculado" value={money2(r.calculated)} sub={r.range ? `arbítrio ${money2(r.range.min)} a ${money2(r.range.max)}` : undefined} />
        <Box label="Arredondamento sugerido" value={money2(r.suggested)} />
        <Box
          label={`Valor adotado${rent ? " (mensal)" : ""}`}
          value={money2(r.adopted)}
          sub={r.roundingPct != null ? `diferença ${nf(r.roundingPct)}%` : undefined}
          tone="bg-brand-50"
        />
      </section>

      <section className="card p-4 text-sm">
        <h3 className="mb-1 font-semibold">Grau de fundamentação, item a item</h3>
        <ul className="grid gap-1 sm:grid-cols-2">
          {FUND_ITEMS.map((label, i) => (
            <li key={label}>
              {label}: <strong>{r.fund.items[i] || "não atende"}</strong>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap gap-2">
        <form action={issueAppraisal}>
          <input type="hidden" name="id" value={a.id} />
          <button className="btn-accent" disabled={!r.adopted}>Emitir e abrir o documento</button>
        </form>
        {hasProperty && r.adopted && (
          <form action={applyValueToProperty}>
            <input type="hidden" name="id" value={a.id} />
            <button className="btn-ghost">Usar como {rent ? "aluguel" : "preço de venda"} do imóvel</button>
          </form>
        )}
      </div>
    </div>
  );
}
