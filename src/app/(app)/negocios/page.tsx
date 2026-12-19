import MoneyInput from "@/components/money-input";
import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { createDeal, saveGoal } from "@/app/actions/crm";
import { brl } from "@/lib/format";
import { DEAL_STATUS_LABELS, dealCommission, type Deal, type Goal } from "@/lib/types";

type DealRow = Deal & {
  leads: { id: string; name: string } | null;
  properties: { id: string; code: string; title: string } | null;
};

function thisMonth() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
}

export default async function DealsPage({ searchParams }: PageProps<"/negocios">) {
  const sp = await searchParams;
  const { supabase } = await requireUser();
  const month = typeof sp.mes === "string" && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : thisMonth();
  const [{ data: deals }, { data: goal }] = await Promise.all([
    supabase
      .from("deals")
      .select("*, leads(id, name), properties(id, code, title)")
      .order("created_at", { ascending: false })
      .limit(500)
      .returns<DealRow[]>(),
    supabase.from("goals").select("*").eq("month", `${month}-01`).maybeSingle<Goal>(),
  ]);

  const closedMonth = (deals ?? []).filter((d) => d.status === "fechado" && d.closed_at?.startsWith(month));
  const commissionMonth = closedMonth.reduce((s, d) => s + dealCommission(d), 0);
  const toReceive = (deals ?? [])
    .filter((d) => d.status === "fechado")
    .reduce((s, d) => s + Math.max(0, dealCommission(d) - d.commission_received), 0);
  // Comissão provisionada: negócios ainda em negociação, com comissão informada
  const inProgress = (deals ?? []).filter((d) => d.status === "em_andamento");
  const provisioned = inProgress.reduce((s, d) => s + dealCommission(d), 0);
  const groups: [string, DealRow[]][] = [
    ["Em andamento", (deals ?? []).filter((d) => d.status === "em_andamento")],
    ["Fechados", (deals ?? []).filter((d) => d.status === "fechado")],
    ["Cancelados", (deals ?? []).filter((d) => d.status === "cancelado")],
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold">Negócios, comissões e metas</h1>
        <form action={createDeal} className="ml-auto flex gap-2">
          <select name="kind" className="input w-auto" defaultValue="venda">
            <option value="venda">Venda</option>
            <option value="locacao">Locação</option>
          </select>
          <button className="btn">+ Novo negócio</button>
        </form>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-sm text-slate-600">Comissão em {month.split("-").reverse().join("/")}</p>
          <p className="text-2xl font-semibold">{brl(commissionMonth)}</p>
          <p className="text-xs text-slate-500">{closedMonth.length} negócio(s) fechado(s)</p>
        </div>
        <div className="card p-4">
          <p className="text-sm text-slate-600">Comissão a receber (todos os meses)</p>
          <p className="text-2xl font-semibold">{brl(toReceive)}</p>
        </div>
        <div className="card p-4">
          <p className="text-sm text-slate-600">Comissão provisionada (em negociação)</p>
          <p className="text-2xl font-semibold">{brl(provisioned)}</p>
          <p className="text-xs text-slate-500">{inProgress.length} negócio(s) em andamento</p>
        </div>
        <form action={saveGoal} className="card space-y-2 p-4">
          <p className="text-sm font-medium">Meta do mês</p>
          <input type="month" name="month" defaultValue={month} className="input" />
          <div className="grid grid-cols-2 gap-2">
            <MoneyInput name="commission_target" placeholder="Comissão" defaultValue={goal?.commission_target} />
            <input className="input" name="deals_target" type="number" min={0} placeholder="Negócios" defaultValue={goal?.deals_target ?? ""} />
          </div>
          <button className="btn-ghost w-full">Salvar meta</button>
        </form>
      </section>

      {groups.map(([title, list]) =>
        list.length ? (
          <section key={title} className="space-y-2">
            <h2 className="font-semibold">{title} ({list.length})</h2>
            <ul className="divide-y divide-slate-100 rounded-xl bg-white text-sm ring-1 ring-slate-200">
              {list.map((d) => {
                const c = dealCommission(d);
                const docs = d.documents.length ? `${d.documents.filter((x) => x.done).length}/${d.documents.length} docs` : "";
                return (
                  <li key={d.id}>
                    <Link href={`/negocios/${d.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 hover:bg-slate-50">
                      <span className="rounded bg-slate-100 px-1.5 text-xs">{d.kind === "locacao" ? "Locação" : "Venda"}</span>
                      <span className="font-medium">{d.leads?.name ?? "Sem cliente"}</span>
                      <span className="text-slate-500">{d.properties ? `${d.properties.code} · ${d.properties.title}` : ""}</span>
                      <span className="ml-auto tabular-nums">{d.value ? brl(d.value) : ""}</span>
                      <span className="w-full text-xs text-slate-500 sm:w-auto">
                        comissão {brl(c)}
                        {d.status === "fechado" && c > d.commission_received ? ` · falta receber ${brl(c - d.commission_received)}` : ""}
                        {docs && ` · ${docs}`}
                        {d.closed_at && ` · ${DEAL_STATUS_LABELS[d.status].toLowerCase()} em ${d.closed_at.split("-").reverse().join("/")}`}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null,
      )}
      {!deals?.length && (
        <p className="text-sm text-slate-500">
          Nenhum negócio ainda. Eles são abertos automaticamente quando um lead vai para Vendido ou Alugado, ou pelo botão acima.
        </p>
      )}
    </div>
  );
}
