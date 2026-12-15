import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { listingText } from "@/lib/listing-text";
import { PROPERTY_TYPE_LABELS, type Property } from "@/lib/types";
import MarketplaceKit from "./marketplace-kit";

export default async function MarketplacePage({ params }: PageProps<"/imoveis/[id]/marketplace">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const { data: p } = await supabase.from("properties").select("*").eq("id", id).maybeSingle<Property>();
  if (!p) notFound();

  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const isPublic = p.status === "ativo" || p.status === "reservado";
  const phone = process.env.NEXT_PUBLIC_WHATSAPP_CONTATO;
  const text = listingText(p, isPublic && base ? `${base}/imovel/${p.slug}` : undefined, {
    phone: phone ? phone.replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3") : undefined,
  });
  const price = p.purpose === "locacao" ? p.rent_price : (p.sale_price ?? p.rent_price);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <Link href={`/imoveis/${p.id}`} className="text-sm text-slate-500 hover:underline">
        ← {p.title}
      </Link>
      <h1 className="text-xl font-semibold">Publicar no Marketplace do Facebook</h1>
      <ol className="list-decimal space-y-1 rounded-xl bg-blue-50 p-4 text-sm text-blue-900 [&>li]:ml-4">
        <li>Baixe as fotos (no celular, elas vão para a galeria).</li>
        <li>Toque em <strong>Abrir o Marketplace</strong> e escolha &quot;Imóvel à venda ou para alugar&quot;.</li>
        <li>Copie e cole cada campo abaixo. Leva cerca de 1 minuto.</li>
      </ol>
      <MarketplaceKit
        title={p.title.slice(0, 99)}
        price={price != null ? String(Math.round(price)) : ""}
        text={text}
        photos={p.photos.map((ph, i) => ({
          url: ph.url,
          downloadUrl: `${ph.url}?download=${encodeURIComponent(`${p.code}-${String(i + 1).padStart(2, "0")}.jpg`)}`,
        }))}
        details={{
          Tipo: PROPERTY_TYPE_LABELS[p.type] ?? p.type,
          Quartos: p.bedrooms != null ? String(p.bedrooms) : "",
          Banheiros: p.bathrooms != null ? String(p.bathrooms) : "",
          "Área (m²)": p.area_useful != null ? String(p.area_useful) : p.area_total != null ? String(p.area_total) : "",
          Endereço: [p.street, p.number, p.neighborhood, p.city, p.state].filter(Boolean).join(", "),
        }}
      />
    </div>
  );
}
