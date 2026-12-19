import MoneyInput from "@/components/money-input";
import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { brl } from "@/lib/format";
import { areaOf } from "@/lib/valuation";
import { PROPERTY_STATUS_LABELS, PROPERTY_TYPE_GROUPS, PROPERTY_TYPE_LABELS, type Property } from "@/lib/types";
import {
  addComparablesFromListings,
  addComparablesFromProperties,
  deleteComparable,
  saveComparable,
  toggleComparable,
} from "@/app/actions/appraisals";
import type { Result } from "@/lib/ptam/calc";
import { brDate, nf } from "@/lib/ptam/format";
import { dataStr, subjectArea, type Appraisal, type AppraisalComparable, type MarketListing } from "@/lib/ptam/model";
import {
  CONSERVATION,
  CONSERVATION_LABELS,
  CONSISTENCY,
  STANDARDS,
  STANDARD_LABELS,
  STREET_LEVEL,
  TOPOGRAPHY,
} from "@/lib/ptam/tables";

const norm = (s: string | null | undefined) =>
  (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const groupOf = (type: string) => PROPERTY_TYPE_GROUPS.find((g) => g.types.some(([k]) => k === type))?.title ?? "";

function Sel({ name, value, options }: { name: string; value: string | null; options: [string, string][] }) {
  return (
    <select className="input" name={name} defaultValue={value ?? ""}>
      <option value="">—</option>
      {options.map(([k, v]) => (
        <option key={k} value={k}>{v}</option>
      ))}
    </select>
  );
}
const opts = (r: Record<string, { label: string }>) => Object.entries(r).map(([k, v]) => [k, v.label] as [string, string]);

function ComparableForm({ appraisalId, c, landMode }: { appraisalId: string; c?: AppraisalComparable; landMode: boolean }) {
  const extras = [...(c?.extra_factors ?? []), { name: "", subject: "", comp: "" }, { name: "", subject: "", comp: "" }].slice(0, 3);
  return (
    <form action={saveComparable} className="grid gap-2 text-sm sm:grid-cols-4">
      <input type="hidden" name="appraisal_id" value={appraisalId} />
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="sm:col-span-2">
        <label className="label">Endereço</label>
        <input className="input" name="address" defaultValue={c?.address ?? ""} />
      </div>
      <div>
        <label className="label">Bairro / condomínio</label>
        <input className="input" name="neighborhood" defaultValue={c?.neighborhood ?? ""} />
      </div>
      <div>
        <label className="label">Tipo</label>
        <input className="input" name="type" defaultValue={c?.type ?? ""} />
      </div>
      <div>
        <label className="label">Preço (R$) *</label>
        <MoneyInput name="price" required defaultValue={c?.price} />
      </div>
      <div>
        <label className="label">Natureza</label>
        <select className="input" name="nature" defaultValue={c?.nature ?? "oferta"}>
          <option value="oferta">Oferta (anúncio)</option>
          <option value="transacao">Transação (vendido/alugado)</option>
        </select>
      </div>
      <div>
        <label className="label">Área comparada (m²)</label>
        <input className="input" name="area" inputMode="decimal" defaultValue={c?.area ?? ""} />
      </div>
      <div>
        <label className="label">Data do dado</label>
        <input className="input" type="date" name="ref_date" defaultValue={c?.ref_date ?? ""} />
      </div>
      <div>
        <label className="label">Área do terreno (m²)</label>
        <input className="input" name="land_area" inputMode="decimal" defaultValue={c?.land_area ?? ""} />
      </div>
      <div>
        <label className="label">Área construída (m²){landMode && " *"}</label>
        <input className="input" name="built_area" inputMode="decimal" defaultValue={c?.built_area ?? ""} />
      </div>
      <div>
        <label className="label">Idade (anos)</label>
        <input className="input" name="age" inputMode="decimal" defaultValue={c?.age ?? ""} />
      </div>
      <div>
        <label className="label">Conservação</label>
        <Sel name="conservation" value={c?.conservation ?? null} options={CONSERVATION.map((k) => [k, `${k} — ${CONSERVATION_LABELS[k]}`])} />
      </div>
      <div>
        <label className="label">Padrão</label>
        <Sel name="standard" value={c?.standard ?? null} options={STANDARDS.map((k) => [k, STANDARD_LABELS[k]])} />
      </div>
      <div>
        <label className="label">Topografia</label>
        <Sel name="topography" value={c?.topography ?? null} options={opts(TOPOGRAPHY)} />
      </div>
      <div>
        <label className="label">Nível da rua</label>
        <Sel name="street_level" value={c?.street_level ?? null} options={opts(STREET_LEVEL)} />
      </div>
      <div>
        <label className="label">Consistência</label>
        <Sel name="consistency" value={c?.consistency ?? null} options={opts(CONSISTENCY)} />
      </div>
      <div>
        <label className="label">Fonte (portal, imobiliária, corretor)</label>
        <input className="input" name="source" defaultValue={c?.source ?? ""} />
      </div>
      <div>
        <label className="label">Contato da fonte</label>
        <input className="input" name="contact" defaultValue={c?.contact ?? ""} />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Link do anúncio</label>
        <input className="input" name="link" defaultValue={c?.link ?? ""} />
      </div>
      <div className="sm:col-span-4">
        <p className="label">Outros fatores (opcional): fator do avaliando e do referencial, ex.: padrão 1,00 × 1,10 (fonte IBAPE/SP)</p>
        {extras.map((x, i) => (
          <div key={i} className="mb-1 grid grid-cols-6 gap-2">
            <input className="input col-span-4" name={`xf_name_${i}`} defaultValue={x.name} placeholder="Fator e fonte" />
            <input className="input" name={`xf_subject_${i}`} defaultValue={x.subject} placeholder="Avaliando" />
            <input className="input" name={`xf_comp_${i}`} defaultValue={x.comp} placeholder="Referencial" />
          </div>
        ))}
      </div>
      <div className="sm:col-span-3">
        <label className="label">Observações</label>
        <input className="input" name="notes" defaultValue={c?.notes ?? ""} />
      </div>
      <label className="flex items-center gap-2 pt-5">
        <input type="checkbox" name="has_photo" defaultChecked={c?.has_photo} /> Tem foto
      </label>
      <div className="sm:col-span-4">
        <button className="btn">{c ? "Salvar referencial" : "+ Adicionar referencial"}</button>
      </div>
    </form>
  );
}

const STATUS_STYLE: Record<string, string> = {
  usado: "text-green-700",
  saneado: "text-amber-700",
  excluido: "text-slate-400",
  invalido: "text-red-700",
};

export default async function SampleTab({ appraisal: a, comps, result }: { appraisal: Appraisal; comps: AppraisalComparable[]; result: Result }) {
  const { supabase } = await requireUser();
  const city = dataStr(a.data, "end_municipio");
  const hood = dataStr(a.data, "end_bairro");
  const type = dataStr(a.data, "imovel_tipo_crm");
  const area = subjectArea(a);
  const landMode = a.method === "terreno_de_edificados";

  // Sugestões da carteira: mesma cidade, mesmo grupo de tipo, com preço para a finalidade
  const priceCol = a.purpose === "locacao" ? "rent_price" : "sale_price";
  let pq = supabase.from("properties").select("*").not(priceCol, "is", null).neq("status", "rascunho").limit(400);
  if (a.property_id) pq = pq.neq("id", a.property_id);
  const { data: props } = await pq.returns<Property[]>();
  const usedProps = new Set(comps.map((c) => c.property_id));
  const suggestions = (props ?? [])
    .filter((p) => !usedProps.has(p.id))
    .filter((p) => !city || norm(p.city) === norm(city))
    .filter((p) => !type || a.method !== "direto" || groupOf(p.type) === groupOf(type))
    .map((p) => ({ p, area: areaOf(p) }))
    .filter((x) => x.area)
    .sort((x, y) => {
      const hx = hood && norm(x.p.neighborhood) === norm(hood) ? 0 : 1;
      const hy = hood && norm(y.p.neighborhood) === norm(hood) ? 0 : 1;
      if (hx !== hy) return hx - hy;
      const tx = x.p.type === type ? 0 : 1;
      const ty = y.p.type === type ? 0 : 1;
      if (tx !== ty) return tx - ty;
      return area ? Math.abs(x.area! - area) - Math.abs(y.area! - area) : 0;
    })
    .slice(0, 15);

  // Sugestões da pesquisa de mercado
  let lq = supabase
    .from("market_listings")
    .select("*")
    .eq("purpose", a.purpose)
    .not("price", "is", null)
    .neq("status", "saiu_do_ar")
    .order("collected_at", { ascending: false })
    .limit(400);
  if (city) lq = lq.ilike("city", `%${city.replace(/[%,()]/g, " ")}%`);
  const { data: listings } = await lq.returns<MarketListing[]>();
  const usedListings = new Set(comps.map((c) => c.listing_id));
  const listingSuggestions = (listings ?? [])
    .filter((l) => !usedListings.has(l.id) && l.area)
    .filter((l) => !area || a.method !== "direto" || Math.abs(l.area! - area) / area <= 0.3)
    .sort((x, y) => {
      const hx = hood && norm(x.neighborhood).includes(norm(hood)) ? 0 : 1;
      const hy = hood && norm(y.neighborhood).includes(norm(hood)) ? 0 : 1;
      if (hx !== hy) return hx - hy;
      return area ? Math.abs(x.area! - area) - Math.abs(y.area! - area) : 0;
    })
    .slice(0, 20);

  return (
    <div className="space-y-4">
      <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700 ring-1 ring-slate-200">
        Mesmo tipo, uso e região, área até ±30% da do avaliando{area ? ` (${nf(area * 0.7, 0)} a ${nf(area * 1.3, 0)} m²)` : ""},
        idade e conservação parecidas. Mínimo 3 dados, ideal 5 ou mais (12 para o grau III). Prefira vendas de até 1 ano; anúncio
        recebe o fator de oferta.
      </p>

      <section className="card overflow-x-auto p-4">
        <h2 className="mb-2 font-semibold">Amostra ({comps.length})</h2>
        {!comps.length ? (
          <p className="text-sm text-slate-500">Nenhum referencial ainda. Adicione da carteira, da pesquisa de mercado ou à mão.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-600">
              <tr className="border-b border-slate-200">
                <th className="py-1">Ref.</th>
                <th>Endereço / bairro</th>
                <th className="text-right">Área</th>
                <th className="text-right">Idade</th>
                <th>Cons.</th>
                <th className="text-right">Preço</th>
                <th>Natureza</th>
                <th>Fonte</th>
                <th className="text-right">R$/m² homog.</th>
                <th></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {comps.map((c, i) => {
                const row = result.rows.find((r) => r.id === c.id);
                return (
                  <tr key={c.id} className={c.excluded ? "opacity-50" : ""}>
                    <td className="py-1 font-mono">R{i + 1}</td>
                    <td>
                      {[c.address, c.neighborhood].filter(Boolean).join(" — ") || "—"}
                      <span className="block text-xs text-slate-500">{c.type}</span>
                    </td>
                    <td className="text-right tabular-nums">{nf(c.area, 0)}</td>
                    <td className="text-right tabular-nums">{c.age ?? "—"}</td>
                    <td>{c.conservation ?? "—"}</td>
                    <td className="text-right tabular-nums">{brl(Number(c.price))}</td>
                    <td className="text-xs">{c.nature === "oferta" ? "oferta" : "transação"}{c.ref_date ? ` · ${brDate(c.ref_date)}` : ""}</td>
                    <td className="text-xs">
                      {c.link ? <a href={c.link} target="_blank" className="underline">{c.source || "link"}</a> : c.source}
                    </td>
                    <td className={`text-right tabular-nums ${STATUS_STYLE[row?.status ?? "usado"]}`} title={row?.reason}>
                      {nf(row?.unit)}
                      <span className="block text-[11px]">{row?.status !== "usado" ? row?.status : ""}</span>
                    </td>
                    <td className="whitespace-nowrap text-right text-xs">
                      <form action={toggleComparable} className="inline">
                        <input type="hidden" name="appraisal_id" value={a.id} />
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="excluded" value={c.excluded ? "0" : "1"} />
                        <button className="text-slate-600 hover:underline">{c.excluded ? "incluir" : "tirar"}</button>
                      </form>
                      {" · "}
                      <form action={deleteComparable} className="inline">
                        <input type="hidden" name="appraisal_id" value={a.id} />
                        <input type="hidden" name="id" value={c.id} />
                        <button className="text-red-600 hover:underline">apagar</button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {comps.length > 0 && (
          <div className="mt-3 space-y-2">
            {comps.map((c, i) => (
              <details key={c.id} className="rounded-lg ring-1 ring-slate-200">
                <summary className="cursor-pointer px-3 py-2 text-sm">Editar R{i + 1} (idade, conservação, fatores, fonte)</summary>
                <div className="border-t border-slate-100 p-3">
                  <ComparableForm appraisalId={a.id} c={c} landMode={landMode} />
                </div>
              </details>
            ))}
          </div>
        )}
      </section>

      <section className="card p-4">
        <h2 className="mb-2 font-semibold">Da sua carteira</h2>
        {!suggestions.length ? (
          <p className="text-sm text-slate-500">Nenhum imóvel parecido com preço e área na carteira{city ? ` em ${city}` : ""}.</p>
        ) : (
          <form action={addComparablesFromProperties} className="space-y-2">
            <input type="hidden" name="appraisal_id" value={a.id} />
            <ul className="divide-y divide-slate-100 text-sm">
              {suggestions.map(({ p, area: ar }) => {
                const price = a.purpose === "locacao" ? p.rent_price : p.sale_price;
                return (
                  <li key={p.id} className="flex items-center gap-2 py-1.5">
                    <input type="checkbox" name="property_ids" value={p.id} id={`p-${p.id}`} />
                    <label htmlFor={`p-${p.id}`} className="min-w-0 flex-1">
                      {p.code} · {PROPERTY_TYPE_LABELS[p.type] ?? p.type} · {p.neighborhood} · {nf(ar, 0)} m²
                      <span className="text-xs text-slate-500"> · {PROPERTY_STATUS_LABELS[p.status]}</span>
                    </label>
                    <span className="tabular-nums">{brl(price)}</span>
                    <span className="w-24 text-right text-xs tabular-nums text-slate-500">{brl(Math.round(price! / ar!))}/m²</span>
                  </li>
                );
              })}
            </ul>
            <button className="btn-ghost">Adicionar marcados à amostra</button>
          </form>
        )}
      </section>

      <section className="card p-4">
        <div className="mb-2 flex items-center gap-2">
          <h2 className="font-semibold">Da pesquisa de mercado</h2>
          <Link href="/mercado" className="ml-auto text-sm underline">Importar anúncios</Link>
        </div>
        {!listingSuggestions.length ? (
          <p className="text-sm text-slate-500">
            Nenhum anúncio parecido{city ? ` em ${city}` : ""}. Cole na Pesquisa de mercado a planilha “Imóveis à venda — Rio Preto e
            região”.
          </p>
        ) : (
          <form action={addComparablesFromListings} className="space-y-2">
            <input type="hidden" name="appraisal_id" value={a.id} />
            <ul className="divide-y divide-slate-100 text-sm">
              {listingSuggestions.map((l) => (
                <li key={l.id} className="flex items-center gap-2 py-1.5">
                  <input type="checkbox" name="listing_ids" value={l.id} id={`l-${l.id}`} />
                  <label htmlFor={`l-${l.id}`} className="min-w-0 flex-1">
                    {l.type} · {l.neighborhood} · {nf(l.area, 0)} m²
                    {l.bedrooms != null && ` · ${l.bedrooms}q`}
                    <span className="text-xs text-slate-500"> · {l.advertiser} · {brDate(l.collected_at)}</span>
                  </label>
                  <span className="tabular-nums">{brl(Number(l.price))}</span>
                  <span className="w-24 text-right text-xs tabular-nums text-slate-500">{brl(Math.round(Number(l.price) / Number(l.area)))}/m²</span>
                </li>
              ))}
            </ul>
            <button className="btn-ghost">Adicionar marcados à amostra</button>
          </form>
        )}
      </section>

      <section className="card p-4">
        <h2 className="mb-2 font-semibold">Adicionar à mão</h2>
        <ComparableForm appraisalId={a.id} landMode={landMode} />
      </section>
    </div>
  );
}
