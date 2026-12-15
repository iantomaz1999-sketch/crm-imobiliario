import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import PrintButton from "@/components/print-button";
import Logo from "@/components/logo";
import { brand } from "@/lib/brand";
import { brl } from "@/lib/format";
import { areaOf, valuate, type ValuationProperty } from "@/lib/valuation";
import { PROPERTY_STATUS_LABELS, PROPERTY_TYPE_LABELS } from "@/lib/types";

const FIELDS =
  "id, code, title, status, purpose, type, sale_price, rent_price, area_useful, area_total, bedrooms, parking, neighborhood, city, updated_at";

const m2 = (n: number) => `${brl(Math.round(n))}/m²`;

export default async function ValuationPage({ params, searchParams }: PageProps<"/imoveis/[id]/avaliacao">) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireUser();
  const [{ data: subject }, { data: all }] = await Promise.all([
    supabase.from("properties").select(FIELDS).eq("id", id).maybeSingle<ValuationProperty>(),
    supabase.from("properties").select(FIELDS).returns<ValuationProperty[]>(),
  ]);
  if (!subject) notFound();
  const purpose =
    sp.finalidade === "locacao" || (sp.finalidade !== "venda" && subject.purpose === "locacao") ? "locacao" : "venda";
  const v = valuate(subject, all ?? [], purpose);
  const current = purpose === "locacao" ? subject.rent_price : subject.sale_price;
  const area = areaOf(subject);
  const diff = v?.suggested && current ? Math.round(((current - v.suggested.mid) / v.suggested.mid) * 100) : null;

  return (
    <div className="space-y-3 py-4 print:py-0">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 px-4 print:hidden">
        <Link href={`/imoveis/${id}`} className="text-sm text-slate-500 hover:underline">← Voltar ao imóvel</Link>
        {subject.purpose === "venda_locacao" && (
          <nav className="flex gap-1 text-sm">
            {(["venda", "locacao"] as const).map((k) => (
              <Link
                key={k}
                href={`?finalidade=${k}`}
                className={`rounded-lg px-3 py-1 ${k === purpose ? "bg-brand-800 text-white" : "bg-white ring-1 ring-slate-200"}`}
              >
                {k === "venda" ? "Venda" : "Locação"}
              </Link>
            ))}
          </nav>
        )}
        <div className="ml-auto">
          <PrintButton />
        </div>
      </div>

      <article className="mx-auto max-w-4xl space-y-5 bg-white p-6 ring-1 ring-slate-200 print:ring-0">
        <header className="flex items-start gap-4 border-b border-slate-200 pb-4">
          <Logo layout="full" className="h-16 w-auto" />
          <div className="ml-auto text-right text-sm">
            <h1 className="text-lg font-semibold">Estudo de valor de mercado</h1>
            <p className="text-slate-600">{purpose === "locacao" ? "Locação" : "Venda"} · {new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</p>
          </div>
        </header>

        <section>
          <h2 className="font-semibold">{subject.code} · {subject.title}</h2>
          <p className="text-sm text-slate-600">
            {PROPERTY_TYPE_LABELS[subject.type] ?? subject.type}
            {area && ` · ${area} m²`}
            {subject.bedrooms != null && ` · ${subject.bedrooms} quarto(s)`}
            {subject.parking != null && ` · ${subject.parking} vaga(s)`}
            {[subject.neighborhood, subject.city].filter(Boolean).length > 0 && ` · ${[subject.neighborhood, subject.city].filter(Boolean).join(", ")}`}
          </p>
        </section>

        {!v ? (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            Ainda não há imóveis parecidos com preço e área cadastrados na mesma cidade para comparar. Quanto mais imóveis você
            cadastrar (inclusive os já vendidos ou alugados), melhor fica a avaliação.
          </p>
        ) : (
          <>
            <section className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-600">Preço por m² (mediana)</p>
                <p className="text-xl font-semibold">{m2(v.perM2.median)}</p>
                <p className="text-xs text-slate-500">faixa de {m2(v.perM2.p25)} a {m2(v.perM2.p75)}</p>
              </div>
              <div className="rounded-lg bg-brand-50 p-3 sm:col-span-2">
                <p className="text-xs text-slate-600">Valor sugerido</p>
                {v.suggested ? (
                  <>
                    <p className="text-2xl font-semibold text-brand-800">{brl(Math.round(v.suggested.mid / 1000) * 1000)}</p>
                    <p className="text-xs text-slate-600">
                      entre {brl(Math.round(v.suggested.low / 1000) * 1000)} e {brl(Math.round(v.suggested.high / 1000) * 1000)}
                    </p>
                  </>
                ) : (
                  <p className="text-sm">Informe a área do imóvel para calcular o valor.</p>
                )}
                {current != null && (
                  <p className="mt-1 text-xs text-slate-600">
                    Preço atual: {brl(current)}
                    {diff != null && ` (${diff > 0 ? `${diff}% acima` : diff < 0 ? `${-diff}% abaixo` : "igual à"} da mediana)`}
                  </p>
                )}
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-sm font-semibold">
                {v.comps.length} imóvel(is) comparado(s) {v.scope}
                {!v.sameType && " (tipos parecidos)"}
              </h3>
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-slate-600">
                  <tr className="border-b border-slate-200">
                    <th className="py-1">Imóvel</th>
                    <th className="py-1">Bairro</th>
                    <th className="py-1 text-right">Área</th>
                    <th className="py-1 text-right">Preço</th>
                    <th className="py-1 text-right">R$/m²</th>
                    <th className="py-1 text-right">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {v.comps.map((c) => (
                    <tr key={c.p.id}>
                      <td className="py-1">
                        <Link href={`/imoveis/${c.p.id}`} className="hover:underline">
                          {c.p.code} · {PROPERTY_TYPE_LABELS[c.p.type] ?? c.p.type}
                          {c.p.bedrooms != null && `, ${c.p.bedrooms}q`}
                        </Link>
                      </td>
                      <td className="py-1">{c.p.neighborhood}</td>
                      <td className="py-1 text-right tabular-nums">{c.area} m²</td>
                      <td className="py-1 text-right tabular-nums">{brl(c.price)}</td>
                      <td className="py-1 text-right tabular-nums">{brl(Math.round(c.perM2))}</td>
                      <td className="py-1 text-right text-xs">{PROPERTY_STATUS_LABELS[c.p.status]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}

        <footer className="border-t border-slate-200 pt-3 text-xs text-slate-500">
          Estudo feito com imóveis da carteira de {brand.name} ({brand.creci}). É uma referência de mercado, não um laudo de
          avaliação. Imóveis vendidos e alugados mostram o último preço cadastrado.
        </footer>
      </article>
    </div>
  );
}
