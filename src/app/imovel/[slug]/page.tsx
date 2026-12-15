import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicProperty } from "@/lib/public-properties";
import { brl, whatsappLink } from "@/lib/format";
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
    title: p.title,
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

  const contact = process.env.NEXT_PUBLIC_WHATSAPP_CONTATO;
  const brand = process.env.NEXT_PUBLIC_NOME_IMOBILIARIA ?? "Imobiliária";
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

  return (
    <div className="bg-white">
      <header className="border-b border-slate-200 px-4 py-3 text-sm font-semibold">{brand}</header>

      <div className="mx-auto max-w-5xl">
        {p.photos.length > 0 && (
          <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto sm:grid sm:grid-cols-4 sm:grid-rows-2 sm:p-4">
            {p.photos.map((ph, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={ph.path}
                src={ph.url}
                alt={`${p.title} - foto ${i + 1}`}
                loading={i < 2 ? "eager" : "lazy"}
                className={`aspect-[4/3] w-[90vw] shrink-0 snap-center object-cover sm:w-full sm:rounded-lg ${
                  i === 0 ? "sm:col-span-2 sm:row-span-2 sm:h-full" : ""
                } ${i > 4 ? "sm:hidden" : ""}`}
              />
            ))}
          </div>
        )}

        <div className="grid gap-6 p-4 lg:grid-cols-[1fr_20rem]">
          <article className="space-y-6">
            <div>
              <p className="text-sm text-slate-500">
                {PROPERTY_TYPE_LABELS[p.type] ?? p.type} · {PROPERTY_PURPOSE_LABELS[p.purpose]} · Cód. {p.code}
                {p.status === "reservado" && <span className="ml-2 rounded bg-amber-100 px-1.5 text-amber-800">Reservado</span>}
              </p>
              <h1 className="mt-1 text-2xl font-semibold">{p.title}</h1>
              {place && <p className="mt-1 text-slate-600">{place}</p>}
            </div>

            {facts.length > 0 && (
              <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                {facts.map(([v, l]) => (
                  <li key={l} className="rounded-lg bg-slate-50 p-2 text-center">
                    <p className="font-semibold">{v}</p>
                    <p className="text-xs text-slate-500">{l}</p>
                  </li>
                ))}
              </ul>
            )}

            {p.description && (
              <section>
                <h2 className="mb-2 text-lg font-semibold">Sobre o imóvel</h2>
                <p className="whitespace-pre-line text-slate-700">{p.description}</p>
              </section>
            )}

            {p.features.length > 0 && (
              <section>
                <h2 className="mb-2 text-lg font-semibold">Diferenciais</h2>
                <ul className="grid grid-cols-2 gap-1 text-slate-700 sm:grid-cols-3">
                  {p.features.map((f) => (
                    <li key={f}>✓ {f}</li>
                  ))}
                </ul>
              </section>
            )}

            {video && (
              <iframe
                src={video}
                title="Vídeo do imóvel"
                className="aspect-video w-full rounded-lg"
                allowFullScreen
              />
            )}

            {p.latitude != null && p.longitude != null && (
              <section>
                <h2 className="mb-2 text-lg font-semibold">Localização</h2>
                <iframe
                  title="Mapa"
                  className="h-72 w-full rounded-lg"
                  loading="lazy"
                  src={`https://www.openstreetmap.org/export/embed.html?bbox=${p.longitude - 0.01},${p.latitude - 0.006},${p.longitude + 0.01},${p.latitude + 0.006}&layer=mapnik&marker=${p.latitude},${p.longitude}`}
                />
              </section>
            )}
          </article>

          <aside className="lg:sticky lg:top-4 lg:self-start">
            <div className="space-y-2 rounded-xl p-4 ring-1 ring-slate-200">
              {p.purpose !== "locacao" && p.sale_price != null && (
                <p>
                  <span className="text-sm text-slate-500">Venda</span>
                  <br />
                  <span className="text-2xl font-semibold">{brl(p.sale_price)}</span>
                </p>
              )}
              {p.purpose !== "venda" && p.rent_price != null && (
                <p>
                  <span className="text-sm text-slate-500">Aluguel</span>
                  <br />
                  <span className="text-2xl font-semibold">{brl(p.rent_price)}</span>
                  <span className="text-sm text-slate-500">/mês</span>
                </p>
              )}
              <dl className="space-y-1 border-t border-slate-100 pt-2 text-sm text-slate-600">
                {p.condo_fee != null && (
                  <div className="flex justify-between"><dt>Condomínio</dt><dd>{brl(p.condo_fee)}/mês</dd></div>
                )}
                {p.iptu != null && (
                  <div className="flex justify-between"><dt>IPTU</dt><dd>{brl(p.iptu)}/ano</dd></div>
                )}
              </dl>
              {contact && (
                <a
                  href={whatsappLink(contact, `Olá! Tenho interesse no imóvel ${p.code}: ${p.title}`)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 flex w-full items-center justify-center rounded-lg bg-green-600 px-4 py-3 font-medium text-white hover:bg-green-700"
                >
                  Falar no WhatsApp
                </a>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
