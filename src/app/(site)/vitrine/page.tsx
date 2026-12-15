import type { Metadata } from "next";
import Link from "next/link";
import PropertyCard from "@/components/property-card";
import { brand } from "@/lib/brand";
import { listPublicProperties } from "@/lib/public-properties";
import { PROPERTY_TYPE_LABELS } from "@/lib/types";

export const instant = false;

export const metadata: Metadata = {
  title: `Imóveis à venda e para alugar | ${brand.shortName}`,
  description: `Encontre casas, apartamentos e terrenos com ${brand.shortName}, ${brand.tagline} · ${brand.creci}.`,
};

const PRICE_STEPS = [200000, 300000, 500000, 750000, 1000000, 2000000];
const RENT_STEPS = [1000, 1500, 2000, 3000, 5000];

export default async function VitrinePage({ searchParams }: PageProps<"/vitrine">) {
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const finalidade = get("finalidade");
  const tipo = get("tipo");
  const cidade = get("cidade");
  const quartos = Number(get("quartos") || 0);
  const max = Number(get("max") || 0);
  const ordem = get("ordem") || "recentes";

  const all = await listPublicProperties();
  const cities = [...new Set(all.map((p) => p.city).filter(Boolean) as string[])].sort();
  const types = [...new Set(all.map((p) => p.type))];

  const isRent = finalidade === "locacao";
  const priceOf = (p: (typeof all)[number]) => (isRent ? p.rent_price : (p.sale_price ?? p.rent_price)) ?? 0;

  let list = all.filter((p) => {
    if (finalidade === "venda" && p.purpose === "locacao") return false;
    if (finalidade === "locacao" && p.purpose === "venda") return false;
    if (tipo && p.type !== tipo) return false;
    if (cidade && p.city !== cidade) return false;
    if (quartos && (p.bedrooms ?? 0) < quartos) return false;
    if (max && priceOf(p) > max) return false;
    return true;
  });
  if (ordem === "menor") list = [...list].sort((a, b) => priceOf(a) - priceOf(b));
  if (ordem === "maior") list = [...list].sort((a, b) => priceOf(b) - priceOf(a));

  const steps = isRent ? RENT_STEPS : PRICE_STEPS;

  return (
    <>
      <section className="relative overflow-hidden bg-brand-900 text-white">
        {all[0]?.photos[0] && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={all[0].photos[0].url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-brand-900/60 to-brand-900" />
        <div className="relative mx-auto max-w-6xl px-4 pb-24 pt-14 sm:pt-20">
          <p className="text-sm font-medium uppercase tracking-widest text-accent-300">{brand.tagline}</p>
          <h1 className="mt-2 max-w-2xl font-display text-3xl font-semibold leading-tight sm:text-5xl">
            Encontre o imóvel certo para a sua próxima fase.
          </h1>
          <p className="mt-3 max-w-xl text-brand-100">
            Atendimento próximo, do primeiro contato até a chave na mão.
          </p>
        </div>
      </section>

      <div className="mx-auto -mt-14 max-w-6xl px-4">
        <form className="relative grid gap-3 rounded-2xl bg-white p-4 shadow-xl ring-1 ring-slate-200 sm:grid-cols-6">
          <select name="finalidade" defaultValue={finalidade} className="input" aria-label="Finalidade">
            <option value="">Comprar ou alugar</option>
            <option value="venda">Comprar</option>
            <option value="locacao">Alugar</option>
          </select>
          <select name="tipo" defaultValue={tipo} className="input" aria-label="Tipo">
            <option value="">Todos os tipos</option>
            {types.map((t) => (
              <option key={t} value={t}>{PROPERTY_TYPE_LABELS[t] ?? t}</option>
            ))}
          </select>
          <select name="cidade" defaultValue={cidade} className="input" aria-label="Cidade">
            <option value="">Todas as cidades</option>
            {cities.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select name="quartos" defaultValue={quartos || ""} className="input" aria-label="Quartos">
            <option value="">Quartos</option>
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>{n}+ quartos</option>
            ))}
          </select>
          <select name="max" defaultValue={max || ""} className="input" aria-label="Preço máximo">
            <option value="">Preço até</option>
            {steps.map((v) => (
              <option key={v} value={v}>
                até {v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}
              </option>
            ))}
          </select>
          <button className="btn py-2.5">Buscar</button>
        </form>
      </div>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="mb-5 flex flex-wrap items-end gap-3">
          <h2 className="font-display text-2xl font-semibold text-brand-900">
            {list.length} {list.length === 1 ? "imóvel encontrado" : "imóveis encontrados"}
          </h2>
          <div className="ml-auto flex gap-1 text-sm">
            {[
              ["recentes", "Recentes"],
              ["menor", "Menor preço"],
              ["maior", "Maior preço"],
            ].map(([k, label]) => {
              const params = new URLSearchParams(Object.entries(sp).filter(([, v]) => typeof v === "string") as [string, string][]);
              params.set("ordem", k);
              return (
                <Link
                  key={k}
                  href={`/vitrine?${params}`}
                  className={`rounded-full px-3 py-1 ${ordem === k ? "bg-brand-700 text-white" : "text-slate-600 hover:bg-brand-50"}`}
                >
                  {label}
                </Link>
              );
            })}
          </div>
        </div>

        {list.length === 0 ? (
          <div className="rounded-2xl bg-brand-50 p-10 text-center">
            <p className="font-display text-xl text-brand-900">
              {all.length === 0 ? "Novos imóveis chegando em breve." : "Nenhum imóvel com esses filtros."}
            </p>
            <p className="mt-1 text-slate-600">Me conte o que você procura que eu encontro para você.</p>
            {all.length > 0 && <Link href="/vitrine" className="btn mt-4">Ver todos os imóveis</Link>}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((p) => (
              <PropertyCard key={p.id} p={p} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
