"use server";

import Anthropic from "@anthropic-ai/sdk";
import { requireUser } from "@/lib/supabase/server";
import { brand } from "@/lib/brand";
import { brl } from "@/lib/format";
import { RENT_GUARANTEES, USAGE_LABELS } from "@/lib/portals";
import { PROPERTY_PURPOSE_LABELS, PROPERTY_TYPE_LABELS, type Property } from "@/lib/types";

export type AiListing = {
  portal_titulo: string;
  portal_descricao: string;
  instagram_legenda: string;
  marketplace_titulo: string;
  marketplace_descricao: string;
};

export type AiListingState = { result?: AiListing; error?: string } | undefined;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["portal_titulo", "portal_descricao", "instagram_legenda", "marketplace_titulo", "marketplace_descricao"],
  properties: {
    portal_titulo: { type: "string" },
    portal_descricao: { type: "string" },
    instagram_legenda: { type: "string" },
    marketplace_titulo: { type: "string" },
    marketplace_descricao: { type: "string" },
  },
};

const SYSTEM = `Você escreve anúncios de imóveis em português do Brasil para o corretor ${brand.shortName} (${brand.creci}), de São José do Rio Preto/SP.
Use só os dados fornecidos: não invente medidas, itens, preços nem localização. Se um dado não foi informado, não fale dele.
Tom: profissional, caloroso e direto, sem exageros nem clichês como "imperdível" ou "oportunidade única".

Devolva três versões:
- Portal (ZAP, Viva Real, OLX): título com 40 a 90 caracteres, que comece pelo tipo e diga o principal atrativo e o bairro. Descrição de 600 a 1.500 caracteres, em parágrafos curtos, sem emojis, sem telefone, sem links e sem HTML. Cubra localização, ambientes, diferenciais, condomínio e lazer, e termine com condições (financiamento, permuta ou garantias) quando informadas.
- Instagram: legenda de até 1.200 caracteres. Primeira linha de impacto, depois emojis moderados em lista curta com os números principais, o preço e uma chamada para chamar no WhatsApp ou no direct. No fim, 8 a 12 hashtags locais e do tipo de imóvel.
- Marketplace do Facebook: título com até 90 caracteres. Descrição de até 900 caracteres, objetiva, com os dados principais em linhas curtas e o código do imóvel.`;

function facts(p: Property, siteUrl: string) {
  const list: string[] = [
    `Código: ${p.code}`,
    `Tipo: ${PROPERTY_TYPE_LABELS[p.type] ?? p.type} (${USAGE_LABELS[p.usage] ?? p.usage})`,
    `Finalidade: ${PROPERTY_PURPOSE_LABELS[p.purpose]}`,
  ];
  if (p.purpose !== "locacao" && p.sale_price) list.push(`Preço de venda: ${brl(p.sale_price)}`);
  if (p.purpose !== "venda" && p.rent_price) list.push(`Aluguel: ${brl(p.rent_price)} por mês`);
  if (p.condo_fee) list.push(`Condomínio: ${brl(p.condo_fee)} por mês`);
  if (p.iptu) list.push(`IPTU: ${brl(p.iptu)} por ano`);
  if (p.area_useful) list.push(`Área útil: ${p.area_useful} m²`);
  if (p.area_total) list.push(`Área total: ${p.area_total} m²`);
  if (p.bedrooms != null) list.push(`Quartos: ${p.bedrooms}${p.suites ? ` (${p.suites} suíte${p.suites > 1 ? "s" : ""})` : ""}`);
  if (p.bathrooms != null) list.push(`Banheiros: ${p.bathrooms}`);
  if (p.parking != null) list.push(`Vagas: ${p.parking}`);
  if (p.unit_floor != null) list.push(`Andar: ${p.unit_floor}${p.building_floors ? ` de ${p.building_floors}` : ""}`);
  if (p.year_built) list.push(`Ano de construção: ${p.year_built}`);
  list.push(`Bairro: ${p.neighborhood ?? "não informado"}, ${p.city ?? ""}/${p.state ?? ""}`);
  if (p.features.length) list.push(`Itens: ${p.features.join(", ")}`);
  if (p.accepts_financing) list.push("Aceita financiamento");
  if (p.accepts_exchange) list.push("Aceita permuta");
  if (p.rent_guarantees.length) {
    list.push(`Garantias aceitas: ${p.rent_guarantees.map((g) => RENT_GUARANTEES[g as keyof typeof RENT_GUARANTEES]?.label ?? g).join(", ")}`);
  }
  if (p.description) list.push(`Anotações do corretor sobre o imóvel: ${p.description}`);
  if (siteUrl) list.push(`Página do imóvel: ${siteUrl}/imovel/${p.slug}`);
  return list.join("\n");
}

export async function generateAiListing(_prev: AiListingState, formData: FormData): Promise<AiListingState> {
  const { supabase } = await requireUser();
  if (!process.env.ANTHROPIC_API_KEY) {
    return { error: "Falta a chave da IA (variável ANTHROPIC_API_KEY na Vercel)." };
  }
  const id = String(formData.get("id") ?? "");
  const extra = String(formData.get("extra") ?? "").trim().slice(0, 1000);
  const { data: p } = await supabase.from("properties").select("*").eq("id", id).maybeSingle<Property>();
  if (!p) return { error: "Imóvel não encontrado." };

  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const client = new Anthropic();
  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: `Dados do imóvel:\n${facts(p, site)}${extra ? `\n\nPedido do corretor para este anúncio: ${extra}` : ""}`,
        },
      ],
    });
    if (response.stop_reason === "refusal") return { error: "A IA não conseguiu gerar este anúncio. Tente ajustar a descrição." };
    if (response.stop_reason === "max_tokens") return { error: "O texto ficou longo demais. Tente de novo." };
    const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    return { result: JSON.parse(text) as AiListing };
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) return { error: "A chave da IA é inválida. Confira a ANTHROPIC_API_KEY." };
    if (error instanceof Anthropic.RateLimitError) return { error: "Muitos pedidos seguidos. Espere um minuto e tente de novo." };
    if (error instanceof Anthropic.APIError) return { error: `A IA não respondeu (${error.status}). Tente de novo.` };
    if (error instanceof SyntaxError) return { error: "A resposta da IA veio incompleta. Tente de novo." };
    throw error;
  }
}
