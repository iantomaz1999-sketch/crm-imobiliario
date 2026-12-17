import { FEATURE_GROUPS, portalIssues } from "@/lib/portals";
import { listPublicProperties, type PublicProperty } from "@/lib/public-properties";
import { always, cdata, esc, siteBase, xmlResponse } from "@/lib/xml";

/**
 * Feed no padrão próprio do Chaves na Mão (raiz <Document>).
 *   https://SEU-SITE/feed/chavesnamao.xml
 * O portal exige todas as tags, mesmo vazias, na ordem e com a grafia da documentação.
 * Mesmos imóveis do feed VRSync: ativos, com "Enviar para os portais" marcado e ficha completa.
 * Referência: https://tecnologiacnm.github.io/cnm-xml-documentation/
 */

type Finalidade = "RE" | "CO";

/** Tipo do CRM → [finalidade, tipo] com os nomes exatos aceitos pelo Chaves na Mão. */
const CNM_TYPES: Record<string, [Finalidade, string]> = {
  apartamento: ["RE", "Apartamento"],
  studio: ["RE", "Kitnet / Stúdio"],
  kitnet: ["RE", "Kitnet / Stúdio"],
  flat: ["RE", "Flat"],
  cobertura: ["RE", "Cobertura"],
  casa: ["RE", "Casa / Sobrado"],
  casa_vila: ["RE", "Casa / Sobrado"],
  sobrado: ["RE", "Casa / Sobrado"],
  casa_condominio: ["RE", "Casa / Sobrado em Condomínio"],
  terreno: ["RE", "Terreno / Lote"],
  lote_condominio: ["RE", "Terreno em Condomínio"],
  chacara: ["RE", "Sítio / Chácara"],
  sitio_fazenda: ["CO", "Fazenda"],
  sala_comercial: ["CO", "Conj. Comercial / Sala"],
  consultorio: ["CO", "Conj. Comercial / Sala"],
  andar_corporativo: ["CO", "Conj. Comercial / Sala"],
  loja: ["CO", "Ponto Comercial"],
  imovel_comercial: ["CO", "Casa / Sobrado Comercial"],
  galpao: ["CO", "Galpão / Depósito"],
  predio: ["CO", "Prédio"],
  garagem: ["CO", "Garagem"],
  hotel_pousada: ["CO", "Prédio"],
};

/** Itens que vão em <area_comum>; os demais itens da ficha vão em <area_privativa>. */
const COMMON = new Set(
  FEATURE_GROUPS.filter((g) => g.title === "Condomínio e lazer" || g.title === "Segurança").flatMap((g) =>
    g.items.map(([label]) => label),
  ),
);

function typeOf(p: PublicProperty): [Finalidade, string] {
  const t = CNM_TYPES[p.type] ?? CNM_TYPES.apartamento;
  if (p.type === "terreno" && p.usage === "comercial") return ["CO", "Terreno comercial"];
  return t;
}

function money(v: number | null) {
  return v == null ? null : v.toFixed(2);
}

function has(p: PublicProperty, ...labels: string[]) {
  return labels.some((l) => p.features.includes(l)) ? 1 : 0;
}

function dateTime(iso: string | null | undefined) {
  return iso ? iso.slice(0, 19).replace("T", " ") : null;
}

function imovel(p: PublicProperty, base: string) {
  const [finalidade, tipo] = typeOf(p);
  const both = p.purpose === "venda_locacao";
  const rentOnly = p.purpose === "locacao";
  const updated = dateTime(p.updated_at);
  const common = p.features.filter((f) => COMMON.has(f));
  const priv = p.features.filter((f) => !COMMON.has(f) && f !== "Escritura OK");
  const youtube = p.video_url && /^https?:\/\//.test(p.video_url) ? p.video_url : null;
  const tour = p.virtual_tour_url && /^https?:\/\//.test(p.virtual_tour_url) ? p.virtual_tour_url : null;

  return [
    "<imovel>",
    always("referencia", p.code),
    always("codigo_cliente", process.env.CHAVESNAMAO_CODIGO_CLIENTE),
    always("link_cliente", `${base}/imovel/${p.slug}`),
    `<titulo>${cdata(p.title.trim().slice(0, 100))}</titulo>`,
    always("transacao", rentOnly ? "L" : "V"),
    always("transacao2", both ? "L" : null),
    always("finalidade", finalidade),
    always("finalidade2", null),
    always("destaque", 0),
    always("tipo", tipo),
    always("tipo2", null),
    always("valor", money(rentOnly ? p.rent_price : p.sale_price)),
    always("valor_locacao", both ? money(p.rent_price) : null),
    always("valor_iptu", money(p.iptu)),
    always("valor_condominio", money(p.condo_fee)),
    always("area_total", p.area_total),
    always("area_util", p.area_useful),
    always("quartos", p.bedrooms),
    always("suites", p.suites),
    always("garagem", p.parking),
    always("banheiro", p.bathrooms),
    always("closet", has(p, "Closet")),
    always("salas", null),
    always("despensa", has(p, "Despensa")),
    always("bar", null),
    always("cozinha", null),
    always("quarto_empregada", has(p, "Dependência de empregada")),
    always("escritorio", has(p, "Escritório")),
    always("area_servico", has(p, "Área de serviço")),
    always("lareira", has(p, "Lareira")),
    always("varanda", has(p, "Varanda / sacada", "Varanda gourmet")),
    always("lavanderia", has(p, "Lavanderia")),
    always("estado", p.state?.toUpperCase()),
    `<cidade>${cdata(p.city)}</cidade>`,
    `<bairro>${cdata(p.neighborhood)}</bairro>`,
    always("cep", p.zip?.replace(/\D/g, "")),
    `<endereco>${cdata((p.street ?? "").slice(0, 200))}</endereco>`,
    always("numero", p.street ? p.number?.slice(0, 10) : null),
    always("complemento", null),
    `<descritivo>${cdata((p.description ?? "").trim().slice(0, 3000))}</descritivo>`,
    "<fotos_imovel>",
    ...p.photos
      .slice(0, 30)
      .map((ph) => `<foto><url>${esc(ph.url)}</url><data_atualizacao>${esc(updated)}</data_atualizacao></foto>`),
    "</fotos_imovel>",
    always("data_atualizacao", updated),
    always("latitude", p.latitude),
    always("longitude", p.longitude),
    always("video", youtube),
    `<area_comum>${common.map((f) => `<item>${esc(f)}</item>`).join("")}</area_comum>`,
    `<area_privativa>${priv.map((f) => `<item>${esc(f)}</item>`).join("")}</area_privativa>`,
    always("tour_360", tour),
    always("aceita_troca", p.accepts_exchange ? 1 : 0),
    always("periodo_locacao", p.purpose === "venda" ? null : 1),
    always("esconder_endereco_imovel", p.street ? 0 : 1),
    always("aceita_pet", has(p, "Aceita pet")),
    "</imovel>",
  ].join("");
}

export async function GET(request: Request) {
  const base = siteBase(request);
  const properties = (await listPublicProperties()).filter(
    (p) => p.status === "ativo" && p.publish_portals && portalIssues(p).length === 0,
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Document>
<imoveis>
${properties.map((p) => imovel(p, base)).join("\n")}
</imoveis>
</Document>
`;
  return xmlResponse(xml);
}
