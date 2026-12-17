import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { saveAppraiser } from "@/app/actions/appraisals";
import type { AppraiserProfile } from "@/lib/ptam/model";

const FIELDS: [keyof AppraiserProfile, string, boolean?][] = [
  ["name", "Nome completo"],
  ["cpf", "CPF"],
  ["creci", "CRECI"],
  ["cnai", "CNAI (sem ele o documento vira “Parecer de Avaliação Mercadológica”, sem selo)"],
  ["phone", "Telefone"],
  ["email", "E-mail"],
  ["address", "Endereço profissional"],
  ["initials", "Iniciais do nº do PTAM (ex.: IT → IT0001)"],
  ["default_city", "Cidade da emissão"],
  ["education", "Formação", true],
  ["experience", "Experiência profissional", true],
  ["courses", "Cursos e certificados", true],
  ["works", "Trabalhos prestados", true],
];

export default async function AppraiserPage({ searchParams }: PageProps<"/configuracoes/avaliador">) {
  const { salvo } = await searchParams;
  const { supabase } = await requireUser();
  const { data: p } = await supabase.from("appraiser_profile").select("*").eq("id", 1).maybeSingle<AppraiserProfile>();

  return (
    <form action={saveAppraiser} className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <Link href="/avaliacoes" className="text-sm text-slate-500 hover:underline">← Avaliações</Link>
      <h1 className="text-lg font-semibold">Dados do avaliador</h1>
      <p className="text-sm text-slate-600">Preencha uma vez. Vão no encerramento, na assinatura e no currículo (anexo obrigatório) de todo PTAM e laudo.</p>
      {salvo && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Dados salvos.</p>}
      <section className="card grid gap-3 p-4 sm:grid-cols-2">
        {FIELDS.map(([k, label, long]) => (
          <div key={k} className={long ? "sm:col-span-2" : ""}>
            <label className="label">{label}</label>
            {long ? (
              <textarea className="input min-h-20" name={k} defaultValue={(p?.[k] as string) ?? ""} />
            ) : (
              <input className="input" name={k} defaultValue={(p?.[k] as string) ?? ""} />
            )}
          </div>
        ))}
      </section>
      <button className="btn">Salvar</button>
    </form>
  );
}
