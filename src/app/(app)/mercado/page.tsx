import MoneyInput from "@/components/money-input";
import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { brl } from "@/lib/format";
import { deleteListing, importListings, saveListing } from "@/app/actions/appraisals";
import { quartiles } from "@/lib/finance";
import { brDate, nf } from "@/lib/ptam/format";
import { LISTING_STATUS_LABELS, type MarketListing } from "@/lib/ptam/model";

const STATUS_COLORS: Record<string, string> = {
  novo: "bg-blue-100 text-blue-800",
  ativo: "bg-slate-100 text-slate-700",
  preco_caiu: "bg-green-100 text-green-800",
  preco_subiu: "bg-amber-100 text-amber-800",
  saiu_do_ar: "bg-slate-100 text-slate-400",
};

export default async function MarketPage({ searchParams }: PageProps<"/mercado">) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const city = str("cidade").trim();
  const hood = str("bairro").trim();
  const type = str("tipo").trim();
  const purpose = str("finalidade") === "locacao" ? "locacao" : "venda";
  const minArea = Number(str("area_min")) || null;
  const maxArea = Number(str("area_max")) || null;

  const { supabase } = await requireUser();
  let q = supabase
    .from("market_listings")
    .select("*")
    .eq("purpose", purpose)
    .order("collected_at", { ascending: false })
    .limit(500);
  const clean = (s: string) => s.replace(/[%,()]/g, " ");
  if (city) q = q.ilike("city", `%${clean(city)}%`);
  if (hood) q = q.ilike("neighborhood", `%${clean(hood)}%`);
  if (type) q = q.ilike("type", `%${clean(type)}%`);
  if (minArea) q = q.gte("area", minArea);
  if (maxArea) q = q.lte("area", maxArea);
  const { data: listings } = await q.returns<MarketListing[]>();
  const active = (listings ?? []).filter((l) => l.status !== "saiu_do_ar" && l.price && l.area);
  const perM2 = active.map((l) => Number(l.price) / Number(l.area));
  const stats = perM2.length ? { ...quartiles(perM2), mean: perM2.reduce((s, x) => s + x, 0) / perM2.length } : null;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/avaliacoes" className="text-sm text-slate-500 hover:underline">← Avaliações</Link>
        <h1 className="w-full text-lg font-semibold">Pesquisa de mercado</h1>
        <p className="text-sm text-slate-600">
          Anúncios coletados nos portais para usar como amostra nas avaliações. Preço de anúncio é preço pedido: na avaliação ele recebe o
          fator de oferta.
        </p>
      </div>
      {sp.importados && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{sp.importados} anúncio(s) importado(s).</p>}
      {sp.salvo && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Anúncio salvo.</p>}
      {sp.erro && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {sp.erro === "vazio" ? "Cole a linha de cabeçalho e pelo menos um anúncio." : sp.erro === "cabecalho" ? "Não achei a coluna de preço no cabeçalho." : String(sp.erro)}
        </p>
      )}

      <details className="card p-4">
        <summary className="cursor-pointer font-semibold">Importar da planilha (colar)</summary>
        <form action={importListings} className="mt-3 space-y-2 text-sm">
          <p className="text-slate-600">
            Na planilha “Imóveis à venda — Rio Preto e região”, selecione a aba Imóveis com a linha de cabeçalho, copie e cole aqui. Colunas
            reconhecidas: Cidade, Bairro / Condomínio, Tipo, Área, Quartos, Banheiros, Vagas, Preço, Condomínio, IPTU, Anunciante, Link, Data da
            coleta, Status, Observações. Anúncio com o mesmo link é atualizado e marcado se o preço caiu ou subiu.
          </p>
          <textarea name="rows" className="input min-h-40 font-mono text-xs" placeholder={"Cidade\tBairro / Condomínio\tTipo\tÁrea (m²)\tQuartos\tPreço (R$)\tLink"} />
          <div className="flex items-center gap-2">
            <select name="purpose" className="input w-auto" defaultValue={purpose}>
              <option value="venda">Anúncios de venda</option>
              <option value="locacao">Anúncios de aluguel</option>
            </select>
            <button className="btn">Importar</button>
          </div>
        </form>
      </details>

      <details className="card p-4">
        <summary className="cursor-pointer font-semibold">Cadastrar um anúncio</summary>
        <form action={saveListing} className="mt-3 grid gap-2 text-sm sm:grid-cols-4">
          <select name="purpose" className="input" defaultValue={purpose}>
            <option value="venda">Venda</option>
            <option value="locacao">Aluguel</option>
          </select>
          <input className="input" name="city" placeholder="Cidade" defaultValue="São José do Rio Preto" />
          <input className="input" name="neighborhood" placeholder="Bairro / condomínio" />
          <input className="input" name="type" placeholder="Tipo (Casa, Apartamento...)" />
          <input className="input" name="area" placeholder="Área (m²)" />
          <input className="input" name="land_area" placeholder="Terreno (m²)" />
          <input className="input" name="bedrooms" placeholder="Quartos" />
          <input className="input" name="parking" placeholder="Vagas" />
          <MoneyInput name="price" placeholder="Preço" required />
          <input className="input" name="advertiser" placeholder="Anunciante / imobiliária" />
          <input className="input" name="contact" placeholder="Contato" />
          <input className="input" name="link" placeholder="Link do anúncio" />
          <input className="input sm:col-span-3" name="notes" placeholder="Observações" />
          <button className="btn">Salvar</button>
        </form>
      </details>

      <form className="flex flex-wrap gap-2 text-sm">
        <select name="finalidade" defaultValue={purpose} className="input w-auto">
          <option value="venda">Venda</option>
          <option value="locacao">Aluguel</option>
        </select>
        <input name="cidade" defaultValue={city} placeholder="Cidade" className="input w-44" />
        <input name="bairro" defaultValue={hood} placeholder="Bairro / condomínio" className="input w-44" />
        <input name="tipo" defaultValue={type} placeholder="Tipo" className="input w-36" />
        <input name="area_min" defaultValue={str("area_min")} placeholder="Área mín." className="input w-24" />
        <input name="area_max" defaultValue={str("area_max")} placeholder="Área máx." className="input w-24" />
        <button className="btn-ghost">Filtrar</button>
      </form>

      {stats && (
        <section className="grid gap-3 sm:grid-cols-4">
          <div className="card p-3"><p className="text-xs text-slate-600">Anúncios ativos</p><p className="text-lg font-semibold">{active.length}</p></div>
          <div className="card p-3"><p className="text-xs text-slate-600">R$/m² médio</p><p className="text-lg font-semibold">{nf(stats.mean)}</p></div>
          <div className="card p-3"><p className="text-xs text-slate-600">R$/m² mediano</p><p className="text-lg font-semibold">{nf(stats.median)}</p></div>
          <div className="card p-3"><p className="text-xs text-slate-600">Faixa central (25% a 75%)</p><p className="text-lg font-semibold">{nf(stats.p25, 0)} a {nf(stats.p75, 0)}</p></div>
        </section>
      )}

      {!listings?.length ? (
        <p className="card p-6 text-sm text-slate-600">Nenhum anúncio com esses filtros.</p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-600">
              <tr className="border-b border-slate-200">
                <th className="px-3 py-2">Imóvel</th>
                <th className="text-right">Área</th>
                <th className="text-right">Preço</th>
                <th className="text-right">R$/m²</th>
                <th>Anunciante</th>
                <th>Coleta</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {listings.map((l) => {
                const unit = l.price && l.area ? Number(l.price) / Number(l.area) : null;
                const cheap = unit && stats && unit < stats.p25;
                return (
                  <tr key={l.id}>
                    <td className="px-3 py-1.5">
                      {l.link ? <a href={l.link} target="_blank" className="hover:underline">{l.type ?? "Imóvel"}</a> : (l.type ?? "Imóvel")}
                      <span className="block text-xs text-slate-500">
                        {[l.neighborhood, l.city].filter(Boolean).join(", ")}
                        {l.bedrooms != null && ` · ${l.bedrooms}q`}
                        {l.parking != null && ` · ${l.parking} vaga(s)`}
                      </span>
                    </td>
                    <td className="text-right tabular-nums">{nf(l.area, 0)}</td>
                    <td className="text-right tabular-nums">
                      {brl(l.price)}
                      {l.previous_price && <span className="block text-xs text-slate-500 line-through">{brl(l.previous_price)}</span>}
                    </td>
                    <td className={`text-right tabular-nums ${cheap ? "font-semibold text-green-700" : ""}`} title={cheap ? "Abaixo da faixa central: possível oportunidade" : undefined}>
                      {nf(unit, 0)}
                    </td>
                    <td className="text-xs">{l.advertiser}</td>
                    <td className="text-xs">{brDate(l.collected_at)}</td>
                    <td><span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_COLORS[l.status]}`}>{LISTING_STATUS_LABELS[l.status]}</span></td>
                    <td className="pr-3 text-right">
                      <form action={deleteListing}>
                        <input type="hidden" name="id" value={l.id} />
                        <button className="text-xs text-red-600 hover:underline">apagar</button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
