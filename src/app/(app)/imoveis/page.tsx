import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { brl } from "@/lib/format";
import {
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_STATUS_LABELS,
  PROPERTY_TYPE_LABELS,
  type Property,
} from "@/lib/types";

const STATUS_COLORS: Record<string, string> = {
  ativo: "bg-green-100 text-green-800",
  rascunho: "bg-slate-100 text-slate-700",
  reservado: "bg-amber-100 text-amber-800",
  vendido: "bg-blue-100 text-blue-800",
  alugado: "bg-blue-100 text-blue-800",
  inativo: "bg-slate-100 text-slate-500",
};

export default async function PropertiesPage({ searchParams }: PageProps<"/imoveis">) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = str("q").trim();
  const status = str("status");
  const purpose = str("purpose");
  const type = str("type");

  const { supabase } = await requireUser();
  let query = supabase
    .from("properties")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(300);
  if (status) query = query.eq("status", status);
  if (purpose) query = query.eq("purpose", purpose);
  if (type) query = query.eq("type", type);
  if (q) {
    const s = q.replace(/[%,()]/g, " ");
    query = query.or(`title.ilike.%${s}%,code.ilike.%${s}%,neighborhood.ilike.%${s}%,city.ilike.%${s}%`);
  }
  const { data: properties } = await query.returns<Property[]>();

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold">Imóveis</h1>
        <span className="text-sm text-slate-500">{properties?.length ?? 0}</span>
        <Link href="/imoveis/ficha-em-branco" className="btn-ghost ml-auto">
          Ficha em branco
        </Link>
        <Link href="/imoveis/novo" className="btn">
          + Cadastrar imóvel
        </Link>
      </div>

      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Título, código, bairro, cidade" className="input w-60" />
        <select name="status" defaultValue={status} className="input w-auto">
          <option value="">Todas as situações</option>
          {Object.entries(PROPERTY_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select name="purpose" defaultValue={purpose} className="input w-auto">
          <option value="">Venda e locação</option>
          {Object.entries(PROPERTY_PURPOSE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select name="type" defaultValue={type} className="input w-auto">
          <option value="">Todos os tipos</option>
          {Object.entries(PROPERTY_TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <button className="btn-ghost">Filtrar</button>
      </form>

      {properties?.length === 0 && (
        <p className="text-sm text-slate-500">Nenhum imóvel encontrado.</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {properties?.map((p) => (
          <Link
            key={p.id}
            href={`/imoveis/${p.id}`}
            className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200 hover:ring-slate-400"
          >
            {p.photos[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.photos[0].url} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
            ) : (
              <div className="flex aspect-[4/3] items-center justify-center bg-slate-100 text-sm text-slate-400">
                Sem fotos
              </div>
            )}
            <div className="space-y-1 p-3 text-sm">
              <div className="flex items-center gap-2 text-xs">
                <span className={`rounded px-1.5 py-0.5 ${STATUS_COLORS[p.status]}`}>
                  {PROPERTY_STATUS_LABELS[p.status]}
                </span>
                <span className="text-slate-500">{p.code}</span>
                <span className="ml-auto text-slate-500">{PROPERTY_TYPE_LABELS[p.type] ?? p.type}</span>
              </div>
              <p className="line-clamp-2 font-medium">{p.title}</p>
              <p className="text-slate-500">
                {[p.neighborhood, p.city].filter(Boolean).join(", ") || "Endereço não informado"}
              </p>
              <p className="text-slate-600">
                {[
                  p.area_useful && `${p.area_useful} m²`,
                  p.bedrooms != null && `${p.bedrooms} qto`,
                  p.parking != null && `${p.parking} vaga`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <p className="font-semibold">
                {p.purpose !== "locacao" && brl(p.sale_price)}
                {p.purpose === "venda_locacao" && p.sale_price && p.rent_price && " · "}
                {p.purpose !== "venda" && p.rent_price != null && `${brl(p.rent_price)}/mês`}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
