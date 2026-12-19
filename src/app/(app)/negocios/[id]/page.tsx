import MoneyInput from "@/components/money-input";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { deleteDeal, updateDeal } from "@/app/actions/crm";
import { brl } from "@/lib/format";
import { DEAL_STATUS_LABELS, dealCommission, type Deal, type Lead, type Property } from "@/lib/types";
import { CONTRACT_FIELDS } from "@/lib/contract";

export default async function DealPage({ params, searchParams }: PageProps<"/negocios/[id]">) {
  const { id } = await params;
  const { salvo } = await searchParams;
  const { supabase } = await requireUser();
  const { data: deal } = await supabase.from("deals").select("*").eq("id", id).maybeSingle<Deal>();
  if (!deal) notFound();
  const [{ data: lead }, { data: property }] = await Promise.all([
    deal.lead_id
      ? supabase.from("leads").select("id, name").eq("id", deal.lead_id).maybeSingle<Pick<Lead, "id" | "name">>()
      : Promise.resolve({ data: null }),
    deal.property_id
      ? supabase.from("properties").select("id, code, title").eq("id", deal.property_id).maybeSingle<Pick<Property, "id" | "code" | "title">>()
      : Promise.resolve({ data: null }),
  ]);
  const c = dealCommission(deal);
  const fields = CONTRACT_FIELDS[deal.kind];

  return (
    <form action={updateDeal} className="mx-auto w-full max-w-4xl space-y-4 p-4">
      <input type="hidden" name="id" value={deal.id} />
      <div>
        <Link href="/negocios" className="text-sm text-slate-500 hover:underline">← Negócios</Link>
        <h1 className="text-xl font-semibold">
          {deal.kind === "locacao" ? "Locação" : "Venda"}
          {lead ? ` · ${lead.name}` : ""}
        </h1>
        <p className="text-sm text-slate-500">
          {lead && <Link href={`/leads/${lead.id}`} className="underline">Abrir lead</Link>}
          {lead && property && " · "}
          {property && <Link href={`/imoveis/${property.id}`} className="underline">{property.code} · {property.title}</Link>}
        </p>
        {salvo && <p className="mt-2 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Negócio salvo.</p>}
      </div>

      <section className="grid gap-3 rounded-xl bg-white p-4 ring-1 ring-slate-200 sm:grid-cols-4">
        <div>
          <label className="label">Tipo</label>
          <select className="input" name="kind" defaultValue={deal.kind}>
            <option value="venda">Venda</option>
            <option value="locacao">Locação</option>
          </select>
        </div>
        <div>
          <label className="label">Situação</label>
          <select className="input" name="status" defaultValue={deal.status}>
            {Object.entries(DEAL_STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">{deal.kind === "locacao" ? "Aluguel mensal (R$)" : "Valor da venda (R$)"}</label>
          <MoneyInput name="value" defaultValue={deal.value} />
        </div>
        <div>
          <label className="label">Data de fechamento</label>
          <input className="input" type="date" name="closed_at" defaultValue={deal.closed_at ?? ""} />
        </div>
        <div>
          <label className="label">Comissão (%)</label>
          <input className="input" name="commission_pct" defaultValue={deal.commission_pct ?? ""} />
          <p className="mt-1 text-xs text-slate-500">{deal.kind === "locacao" ? "100% = 1º aluguel" : "sobre o valor da venda"}</p>
        </div>
        <div>
          <label className="label">ou valor fixo (R$)</label>
          <MoneyInput name="commission_value" defaultValue={deal.commission_value} />
        </div>
        <div>
          <label className="label">Já recebido (R$)</label>
          <MoneyInput name="commission_received" defaultValue={deal.commission_received || null} />
        </div>
        <div>
          <label className="label">Previsão de recebimento</label>
          <input className="input" type="date" name="commission_due_date" defaultValue={deal.commission_due_date ?? ""} />
        </div>
        <p className="text-sm sm:col-span-4">
          Comissão: <strong>{brl(c)}</strong>
          {c > deal.commission_received && ` · falta receber ${brl(c - deal.commission_received)}`}
        </p>
      </section>

      <section className="space-y-2 rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold">
          Documentos ({deal.documents.filter((d) => d.done).length}/{deal.documents.length})
        </h2>
        <ul className="space-y-1 text-sm">
          {deal.documents.map((d, i) => (
            <li key={i} className="flex items-center gap-2">
              <input type="checkbox" name="doc_done" value={String(i)} defaultChecked={d.done} aria-label="Entregue" />
              <input className="input py-1" name="doc_name" defaultValue={d.name} />
            </li>
          ))}
        </ul>
        <input className="input" name="doc_new" placeholder="+ Adicionar documento" />
        <p className="text-xs text-slate-500">Para tirar um item, apague o nome dele e salve.</p>
      </section>

      <section className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold">Dados para proposta e contrato</h2>
        {fields.map((g) => (
          <fieldset key={g.title} className="grid gap-2 sm:grid-cols-3">
            <legend className="mb-1 text-sm font-medium text-slate-600">{g.title}</legend>
            {g.fields.map(([k, label, hint]) => (
              <div key={k} className={hint === "wide" ? "sm:col-span-3" : ""}>
                <label className="label">{label}</label>
                <input className="input" name={`c_${k}`} defaultValue={deal.contract[k] ?? ""} />
              </div>
            ))}
          </fieldset>
        ))}
        <div>
          <label className="label">Observações</label>
          <textarea className="input" name="notes" rows={2} defaultValue={deal.notes ?? ""} />
        </div>
      </section>

      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] lg:bottom-0 -mx-4 flex flex-wrap items-center gap-2 border-t border-slate-200 bg-white/95 px-4 py-3">
        <button name="next" value="proposta" className="btn-ghost">Salvar e gerar proposta</button>
        {deal.kind === "locacao" && (
          <button name="next" value="contrato" className="btn-ghost">Salvar e gerar contrato de locação</button>
        )}
        <button className="btn ml-auto">Salvar</button>
      </div>
      <button formAction={deleteDeal} className="text-sm text-red-600 hover:underline">Excluir negócio</button>
    </form>
  );
}
