import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { brl } from "@/lib/format";
import { createAppraisal } from "@/app/actions/appraisals";
import type { Property } from "@/lib/types";
import {
  APPRAISAL_STATUS_LABELS,
  DOC_TYPE_LABELS,
  subjectAddress,
  type Appraisal,
} from "@/lib/ptam/model";

const STATUS_COLORS: Record<string, string> = {
  proposta: "bg-slate-100 text-slate-700",
  vistoria: "bg-amber-100 text-amber-800",
  calculo: "bg-amber-100 text-amber-800",
  emitido: "bg-green-100 text-green-800",
  entregue: "bg-blue-100 text-blue-800",
  cancelado: "bg-slate-100 text-slate-500",
};

export default async function AppraisalsPage({ searchParams }: PageProps<"/avaliacoes">) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "";
  const { supabase } = await requireUser();
  let q = supabase
    .from("appraisals")
    .select("id, number, status, doc_type, purpose, data, final_value, fee, fee_paid, issued_at, property_id, updated_at")
    .order("updated_at", { ascending: false })
    .limit(300);
  if (status) q = q.eq("status", status);
  const [{ data: list }, { data: properties }] = await Promise.all([
    q.returns<Appraisal[]>(),
    supabase
      .from("properties")
      .select("id, code, title")
      .order("updated_at", { ascending: false })
      .limit(500)
      .returns<Pick<Property, "id" | "code" | "title">[]>(),
  ]);
  const feesOpen = (list ?? []).filter((a) => a.fee && !a.fee_paid && a.status !== "cancelado").reduce((s, a) => s + Number(a.fee), 0);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold">Avaliações (PTAM e laudos)</h1>
        <span className="text-sm text-slate-500">{list?.length ?? 0}</span>
        <Link href="/mercado" className="btn-ghost ml-auto">Pesquisa de mercado</Link>
        <Link href="/configuracoes/avaliador" className="btn-ghost">Dados do avaliador</Link>
      </div>

      <form action={createAppraisal} className="card flex flex-wrap items-end gap-2 p-3 text-sm">
        <div className="min-w-56 flex-1">
          <label className="label">Imóvel avaliando</label>
          <select name="property_id" className="input" defaultValue="">
            <option value="">Imóvel fora da carteira (preencher à mão)</option>
            {(properties ?? []).map((p) => (
              <option key={p.id} value={p.id}>{p.code} · {p.title}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Finalidade</label>
          <select name="purpose" className="input w-auto" defaultValue="">
            <option value="">Igual ao imóvel</option>
            <option value="venda">Venda</option>
            <option value="locacao">Locação</option>
          </select>
        </div>
        <div>
          <label className="label">Documento</label>
          <select name="doc_type" className="input w-auto" defaultValue="ptam">
            {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
        <button className="btn">+ Nova avaliação</button>
      </form>

      <div className="flex flex-wrap gap-1 text-sm">
        {[["", "Todas"], ...Object.entries(APPRAISAL_STATUS_LABELS)].map(([k, v]) => (
          <Link
            key={k}
            href={k ? `?status=${k}` : "/avaliacoes"}
            className={`rounded-lg px-3 py-1 ${k === status ? "bg-brand-800 text-white" : "bg-white ring-1 ring-slate-200"}`}
          >
            {v}
          </Link>
        ))}
        {feesOpen > 0 && <span className="ml-auto self-center text-slate-600">Honorários a receber: <strong>{brl(feesOpen)}</strong></span>}
      </div>

      {!list?.length ? (
        <p className="card p-6 text-sm text-slate-600">
          Nenhuma avaliação ainda. Escolha o imóvel acima e clique em Nova avaliação: os dados do cadastro e do proprietário
          já entram na caracterização.
        </p>
      ) : (
        <ul className="card divide-y divide-slate-100">
          {list.map((a) => (
            <li key={a.id}>
              <Link href={`/avaliacoes/${a.id}`} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm hover:bg-slate-50">
                <span className="font-mono text-xs text-slate-500">{a.number}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{subjectAddress(a.data) || "Imóvel sem endereço"}</span>
                  <span className="block text-xs text-slate-500">
                    {DOC_TYPE_LABELS[a.doc_type]} · {a.purpose === "locacao" ? "locação" : "venda"}
                    {a.data.solicitante_nome ? ` · ${a.data.solicitante_nome}` : ""}
                  </span>
                </span>
                {a.final_value != null && (
                  <span className="tabular-nums font-semibold">
                    {brl(Number(a.final_value))}{a.purpose === "locacao" ? "/mês" : ""}
                  </span>
                )}
                <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_COLORS[a.status]}`}>{APPRAISAL_STATUS_LABELS[a.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
