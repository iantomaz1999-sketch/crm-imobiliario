import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { brl } from "@/lib/format";
import { dealCommission, type Deal, type Lead, type Stage } from "@/lib/types";

const PERIODS = [
  { key: "30", label: "30 dias" },
  { key: "90", label: "90 dias" },
  { key: "365", label: "12 meses" },
  { key: "tudo", label: "Tudo" },
];

function nowMs() {
  return Date.now();
}

type Row = { source: string; total: number; open: number; won: number; lost: number; visits: number; commission: number };

export default async function ReportsPage({ searchParams }: PageProps<"/relatorios">) {
  const { supabase } = await requireUser();
  const sp = await searchParams;
  const period = PERIODS.find((p) => p.key === sp.periodo)?.key ?? "90";
  const since = period === "tudo" ? null : new Date(nowMs() - Number(period) * 86_400_000).toISOString();

  let leadsQuery = supabase.from("leads").select("id, source, stage_id, created_at");
  if (since) leadsQuery = leadsQuery.gte("created_at", since);
  const [{ data: leads }, { data: stages }, { data: visits }, { data: deals }] = await Promise.all([
    leadsQuery.returns<Pick<Lead, "id" | "source" | "stage_id" | "created_at">[]>(),
    supabase.from("stages").select("id, kind").returns<Pick<Stage, "id" | "kind">[]>(),
    supabase.from("visits").select("lead_id").returns<{ lead_id: string }[]>(),
    supabase.from("deals").select("*").eq("status", "fechado").returns<Deal[]>(),
  ]);

  const kind = new Map((stages ?? []).map((s) => [s.id, s.kind]));
  const visitedLeads = new Set((visits ?? []).map((v) => v.lead_id));
  const commissionByLead = new Map<string, number>();
  for (const d of deals ?? []) if (d.lead_id) commissionByLead.set(d.lead_id, (commissionByLead.get(d.lead_id) ?? 0) + dealCommission(d));

  const rows = new Map<string, Row>();
  for (const l of leads ?? []) {
    const source = l.source?.trim() || "Sem origem";
    const r = rows.get(source) ?? { source, total: 0, open: 0, won: 0, lost: 0, visits: 0, commission: 0 };
    r.total++;
    const k = kind.get(l.stage_id);
    if (k === "won") r.won++;
    else if (k === "lost") r.lost++;
    else r.open++;
    if (visitedLeads.has(l.id)) r.visits++;
    r.commission += commissionByLead.get(l.id) ?? 0;
    rows.set(source, r);
  }
  const list = [...rows.values()].sort((a, b) => b.total - a.total);
  const total = list.reduce((s, r) => s + r.total, 0);
  const max = Math.max(1, ...list.map((r) => r.total));
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
  const best = [...list].filter((r) => r.total >= 3).sort((a, b) => b.won / b.total - a.won / a.total)[0];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold">Origem dos leads</h1>
        <nav className="ml-auto flex gap-1 text-sm">
          {PERIODS.map((p) => (
            <Link
              key={p.key}
              href={`/relatorios?periodo=${p.key}`}
              className={`rounded-lg px-3 py-1 ${p.key === period ? "bg-brand-800 text-white" : "bg-white ring-1 ring-slate-200"}`}
            >
              {p.label}
            </Link>
          ))}
        </nav>
      </div>

      <p className="text-sm text-slate-600">
        {total} lead(s) chegaram no período.
        {best && ` A origem que mais converte é ${best.source} (${pct(best.won, best.total)} fechados).`}
      </p>

      {list.length === 0 ? (
        <p className="text-sm text-slate-500">Nenhum lead no período.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-600">
              <tr>
                <th className="px-3 py-2">Origem</th>
                <th className="px-3 py-2">Leads</th>
                <th className="px-3 py-2 text-right">Em andamento</th>
                <th className="px-3 py-2 text-right">Visitaram</th>
                <th className="px-3 py-2 text-right">Fechados</th>
                <th className="px-3 py-2 text-right">Perdidos</th>
                <th className="px-3 py-2 text-right">Conversão</th>
                <th className="px-3 py-2 text-right">Comissão</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((r) => (
                <tr key={r.source}>
                  <td className="px-3 py-2 font-medium">{r.source}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <div className="h-2.5 w-24 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-accent-500" style={{ width: `${(r.total / max) * 100}%` }} />
                      </div>
                      <span className="tabular-nums">{r.total}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.open}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.visits}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-green-700">{r.won}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-500">{r.lost}</td>
                  <td className="px-3 py-2 text-right tabular-nums font-medium">{pct(r.won, r.total)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.commission ? brl(r.commission) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-slate-500">
        A origem é o campo &quot;Origem&quot; de cada lead. Leads que chegam pelos portais, pelo site e pelo WhatsApp já entram com a origem preenchida.
      </p>
    </div>
  );
}
