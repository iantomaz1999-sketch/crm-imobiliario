import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Gallery from "@/components/gallery";
import PropertyCard from "@/components/property-card";
import LeadForm from "@/components/lead-form";
import { brand } from "@/lib/brand";
import { brl, whatsappLink } from "@/lib/format";
import { getPublicProperty, listPublicProperties } from "@/lib/public-properties";
import { PROPERTY_PURPOSE_LABELS, PROPERTY_TYPE_LABELS } from "@/lib/types";

// A página bloqueia até ter os dados (o imóvel em si fica em cache), assim o
// Facebook e o WhatsApp recebem o HTML completo com título e foto.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/imovel/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = await getPublicProperty(slug);
  if (!p) return { title: "Imóvel não encontrado" };
  const place = [p.neighborhood, p.city].filter(Boolean).join(", ");
  const price = p.purpose === "locacao" ? `${brl(p.rent_price)}/mês` : brl(p.sale_price);
  const description = [price, place, p.description?.slice(0, 140)].filter(Boolean).join(" · ");
  return {
    title: `${p.title} | ${brand.shortName}`,
    description,
    openGraph: {
      title: p.title,
      description,
      images: p.photos.slice(0, 1).map((ph) => ({ url: ph.url })),
      type: "website",
    },
  };
}

function youtubeEmbed(url: string | null) {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

export default async function PublicPropertyPage({ params }: PageProps<"/imovel/[slug]">) {
  const { slug } = await params;
  const p = await getPublicProperty(slug);
  if (!p) notFound();

  const all = await listPublicProperties();
  const related = all
    .filter((o) => o.id !== p.id && (o.type === p.type || o.city === p.city) && o.purpose === p.purpose)
    .slice(0, 3);

  const place = [p.street && `${p.street}${p.number ? `, ${p.number}` : ""}`, p.neighborhood, p.city && `${p.city}/${p.state ?? ""}`]
    .filter(Boolean)
    .join(" · ");
  const facts = [
    p.area_useful && [`${p.area_useful} m²`, "área útil"],
    p.area_total && [`${p.area_total} m²`, "área total"],
    p.bedrooms != null && [String(p.bedrooms), p.bedrooms === 1 ? "quarto" : "quartos"],
    p.suites && [String(p.suites), p.suites === 1 ? "suíte" : "suítes"],
    p.bathrooms != null && [String(p.bathrooms), p.bathrooms === 1 ? "banheiro" : "banheiros"],
    p.parking != null && [String(p.parking), p.parking === 1 ? "vaga" : "vagas"],
  ].filter(Boolean) as [string, string][];
  const video = youtubeEmbed(p.video_url);
  const wa = brand.whatsapp ? whatsappLink(brand.whatsapp, `Olá! Tenho interesse no imóvel ${p.code}: ${p.title}`) : null;
  const visit = brand.whatsapp
    ? whatsappLink(brand.whatsapp, `Olá! Gostaria de agendar uma visita ao imóvel ${p.code}: ${p.title}`)
    : null;

  return (
    <div className="mx-auto max-w-6xl px-0 pb-16 sm:px-4 sm:pt-6">
      <nav className="hidden pb-3 text-sm text-slate-500 sm:block">
        <Link href="/vitrine" className="hover:text-brand-700">Imóveis</Link>
        {" / "}
        <Link href={`/vitrine?tipo=${p.type}`} className="hover:text-brand-700">{PROPERTY_TYPE_LABELS[p.type] ?? p.type}</Link>
        {p.city && <> {" / "}<Link href={`/vitrine?cidade=${encodeURIComponent(p.city)}`} className="hover:text-brand-700">{p.city}</Link></>}
      </nav>

      <Gallery photos={p.photos} title={p.title} />

      <div className="grid gap-8 px-4 pt-6 sm:px-0 lg:grid-cols-[1fr_22rem]">
        <article className="space-y-8">
          <header>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent-700">
              {PROPERTY_TYPE_LABELS[p.type] ?? p.type} · {PROPERTY_PURPOSE_LABELS[p.purpose]} · Cód. {p.code}
              {p.status === "reservado" && (
                <span className="ml-2 rounded-full bg-accent-100 px-2 py-0.5 normal-case tracking-normal text-accent-700">Reservado</span>
              )}
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold leading-tight text-brand-900">{p.title}</h1>
            {place && <p className="mt-2 text-slate-600">📍 {place}</p>}
          </header>

          {facts.length > 0 && (
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {facts.map(([v, l]) => (
                <li key={l} className="rounded-xl bg-brand-50 p-3 text-center">
                  <p className="text-lg font-semibold text-brand-800">{v}</p>
                  <p className="text-xs text-slate-600">{l}</p>
                </li>
              ))}
            </ul>
          )}

          {p.description && (
            <section>
              <h2 className="mb-3 font-display text-xl font-semibold text-brand-900">Sobre o imóvel</h2>
              <p className="whitespace-pre-line leading-relaxed text-slate-700">{p.description}</p>
            </section>
          )}

          {p.features.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-xl font-semibold text-brand-900">Diferenciais</h2>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-slate-700">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-100 text-xs text-accent-700">✓</span>
                    {f}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {video && (
            <section>
              <h2 className="mb-3 font-display text-xl font-semibold text-brand-900">Vídeo</h2>
              <iframe src={video} title="Vídeo do imóvel" className="aspect-video w-full rounded-2xl" allowFullScreen />
            </section>
          )}

          {p.latitude != null && p.longitude != null && (
            <section>
              <h2 className="mb-3 font-display text-xl font-semibold text-brand-900">Localização</h2>
              <iframe
                title="Mapa"
                className="h-80 w-full rounded-2xl"
                loading="lazy"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${p.longitude - 0.01},${p.latitude - 0.006},${p.longitude + 0.01},${p.latitude + 0.006}&layer=mapnik&marker=${p.latitude},${p.longitude}`}
              />
            </section>
          )}
        </article>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="space-y-4 rounded-2xl p-5 shadow-lg ring-1 ring-slate-200">
            {p.purpose !== "locacao" && p.sale_price != null && (
              <div>
                <p className="text-sm text-slate-500">Valor de venda</p>
                <p className="text-3xl font-semibold text-brand-800">{brl(p.sale_price)}</p>
              </div>
            )}
            {p.purpose !== "venda" && p.rent_price != null && (
              <div>
                <p className="text-sm text-slate-500">Aluguel</p>
                <p className="text-3xl font-semibold text-brand-800">
                  {brl(p.rent_price)}
                  <span className="text-base font-normal text-slate-500">/mês</span>
                </p>
              </div>
            )}
            {(p.condo_fee != null || p.iptu != null) && (
              <dl className="space-y-1 border-t border-slate-100 pt-3 text-sm text-slate-600">
                {p.condo_fee != null && (
                  <div className="flex justify-between"><dt>Condomínio</dt><dd>{brl(p.condo_fee)}/mês</dd></div>
                )}
                {p.iptu != null && (
                  <div className="flex justify-between"><dt>IPTU</dt><dd>{brl(p.iptu)}/ano</dd></div>
                )}
              </dl>
            )}
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className="flex w-full items-center justify-center rounded-xl bg-[#25D366] px-4 py-3 font-semibold text-white transition hover:brightness-95">
                Falar no WhatsApp
              </a>
            )}
            {visit && (
              <a href={visit} target="_blank" rel="noreferrer" className="btn w-full py-3">
                Agendar visita
              </a>
            )}
            <LeadForm code={p.code} />
            <div className="flex items-center gap-3 border-t border-slate-100 pt-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={brand.icon} alt="" className="h-11 w-11 rounded-full bg-brand-900 p-1.5" />
              <div className="text-sm leading-tight">
                <p className="font-semibold text-brand-900">{brand.shortName}</p>
                <p className="text-slate-500">{brand.tagline} · {brand.creci}</p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-16 px-4 sm:px-0">
          <h2 className="mb-5 font-display text-2xl font-semibold text-brand-900">Você também pode gostar</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((o) => (
              <PropertyCard key={o.id} p={o} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
