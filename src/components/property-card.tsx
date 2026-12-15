import Link from "next/link";
import { brl } from "@/lib/format";
import { PROPERTY_TYPE_LABELS } from "@/lib/types";
import type { PublicProperty } from "@/lib/public-properties";

export default function PropertyCard({ p }: { p: PublicProperty }) {
  const place = [p.neighborhood, p.city].filter(Boolean).join(", ");
  return (
    <Link
      href={`/imovel/${p.slug}`}
      className="group overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-lg"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
        {p.photos[0] && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={p.photos[0].url}
            alt={p.title}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        )}
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-brand-800 shadow">
          {p.purpose === "locacao" ? "Aluguel" : p.purpose === "venda" ? "Venda" : "Venda e aluguel"}
        </span>
        {p.status === "reservado" && (
          <span className="absolute right-3 top-3 rounded-full bg-accent-500 px-2.5 py-1 text-xs font-semibold text-brand-900">
            Reservado
          </span>
        )}
      </div>
      <div className="space-y-2 p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-accent-700">
          {PROPERTY_TYPE_LABELS[p.type] ?? p.type}
          {place && <span className="normal-case tracking-normal text-slate-500"> · {place}</span>}
        </p>
        <h3 className="line-clamp-2 font-display text-lg font-semibold leading-snug text-brand-900">{p.title}</h3>
        <p className="flex flex-wrap gap-x-3 text-sm text-slate-600">
          {p.area_useful != null && <span>{p.area_useful} m²</span>}
          {p.bedrooms != null && <span>{p.bedrooms} {p.bedrooms === 1 ? "quarto" : "quartos"}</span>}
          {p.bathrooms != null && <span>{p.bathrooms} {p.bathrooms === 1 ? "banheiro" : "banheiros"}</span>}
          {p.parking != null && <span>{p.parking} {p.parking === 1 ? "vaga" : "vagas"}</span>}
        </p>
        <p className="pt-1 text-xl font-semibold text-brand-700">
          {p.purpose !== "locacao" && p.sale_price != null
            ? brl(p.sale_price)
            : p.rent_price != null
              ? `${brl(p.rent_price)}/mês`
              : "Consulte"}
        </p>
      </div>
    </Link>
  );
}
