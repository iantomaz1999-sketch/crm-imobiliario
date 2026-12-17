import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { brl } from "@/lib/format";
import { deleteAppraisal } from "@/app/actions/appraisals";
import type { Property } from "@/lib/types";
import {
  APPRAISAL_STATUS_LABELS,
  DOC_TYPE_LABELS,
  runCalculation,
  subjectAddress,
  type Appraisal,
  type AppraisalComparable,
} from "@/lib/ptam/model";
import DataTab from "./data-tab";
import SampleTab from "./sample-tab";
import CalcTab from "./calc-tab";

const TABS = [
  ["dados", "1. Dados e vistoria"],
  ["amostra", "2. Amostra de mercado"],
  ["calculo", "3. Cálculo e valor"],
] as const;

export default async function AppraisalPage({ params, searchParams }: PageProps<"/avaliacoes/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.aba) ? (sp.aba as string) : "dados";
  const { supabase } = await requireUser();
  const [{ data: a }, { data: comps }] = await Promise.all([
    supabase.from("appraisals").select("*").eq("id", id).maybeSingle<Appraisal>(),
    supabase.from("appraisal_comparables").select("*").eq("appraisal_id", id).order("position").returns<AppraisalComparable[]>(),
  ]);
  if (!a) notFound();
  const { data: property } = a.property_id
    ? await supabase.from("properties").select("id, code, title, type").eq("id", a.property_id).maybeSingle<Pick<Property, "id" | "code" | "title" | "type">>()
    : { data: null };
  const result = runCalculation(a, comps ?? []);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 p-4">
      <div className="space-y-1">
        <Link href="/avaliacoes" className="text-sm text-slate-500 hover:underline">← Avaliações</Link>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold">
            {DOC_TYPE_LABELS[a.doc_type]} {a.number}
          </h1>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{APPRAISAL_STATUS_LABELS[a.status]}</span>
          <Link href={`/avaliacoes/${a.id}/documento`} className="btn ml-auto">Ver documento</Link>
        </div>
        <p className="text-sm text-slate-600">
          {subjectAddress(a.data) || "Preencha o endereço na aba Dados"}
          {property && (
            <>
              {" · "}
              <Link href={`/imoveis/${property.id}`} className="underline">{property.code} · {property.title}</Link>
            </>
          )}
        </p>
        <p className="text-sm">
          {result.adopted ? (
            <>
              Valor {a.purpose === "locacao" ? "de locação" : "de mercado"}:{" "}
              <strong className="text-brand-800">{brl(result.adopted)}{a.purpose === "locacao" ? "/mês" : ""}</strong>
              <span className="text-slate-500"> · {result.nUsed} dado(s) · fundamentação {result.fund.grade} · precisão {result.precision}</span>
            </>
          ) : (
            <span className="text-slate-500">Valor aparece quando houver área do avaliando e pelo menos um referencial.</span>
          )}
        </p>
        {sp.salvo && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Salvo.</p>}
        {sp.preco && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Preço do imóvel atualizado com o valor da avaliação.</p>}
        {sp.erro === "preco" && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">Informe o preço do referencial.</p>}
      </div>

      <nav className="flex flex-wrap gap-1 text-sm">
        {TABS.map(([k, label]) => (
          <Link
            key={k}
            href={`?aba=${k}`}
            className={`rounded-lg px-3 py-1.5 ${k === tab ? "bg-brand-800 text-white" : "bg-white ring-1 ring-slate-200 hover:bg-slate-50"}`}
          >
            {label}
            {k === "amostra" && ` (${comps?.length ?? 0})`}
          </Link>
        ))}
      </nav>

      {tab === "dados" && <DataTab appraisal={a} />}
      {tab === "amostra" && <SampleTab appraisal={a} comps={comps ?? []} result={result} />}
      {tab === "calculo" && <CalcTab appraisal={a} comps={comps ?? []} result={result} hasProperty={!!property} />}

      <form action={deleteAppraisal} className="pt-4">
        <input type="hidden" name="id" value={a.id} />
        <button className="text-sm text-red-600 hover:underline">Excluir avaliação</button>
      </form>
    </div>
  );
}
