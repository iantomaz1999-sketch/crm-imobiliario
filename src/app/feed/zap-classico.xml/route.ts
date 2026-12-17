import { brand } from "@/lib/brand";
import { portalIssues, RENT_GUARANTEES } from "@/lib/portals";
import { listPublicProperties, type PublicProperty } from "@/lib/public-properties";
import { cdata, esc, tag, xmlResponse } from "@/lib/xml";

/**
 * Feed no padrão clássico do ZAP (raiz <Carga>), o "XML padrão de mercado" que muitos portais
 * menores ainda leem: Imovelweb, Casa Mineira, Portal CRECI, ImovelGuide e outros.
 *   https://SEU-SITE/feed/zap-classico.xml
 * Mesmos imóveis do feed VRSync: ativos, com "Enviar para os portais" marcado e ficha completa.
 * Referência: https://developers.grupozap.com/feeds/zap/elements/imovel/
 */

/** Tipo do CRM → [TipoImovel, SubTipoImovel, CategoriaImovel] no padrão clássico. */
const ZAP_TYPES: Record<string, [string, string, string]> = {
  apartamento: ["Apartamento", "Apartamento Padrão", "Padrão"],
  studio: ["Apartamento", "Kitchenette/Conjugados", "Padrão"],
  kitnet: ["Apartamento", "Kitchenette/Conjugados", "Padrão"],
  flat: ["Flat/Aparthotel", "Flat", "Padrão"],
  cobertura: ["Apartamento", "Apartamento Padrão", "Cobertura"],
  casa: ["Casa", "Casa Padrão", "Térrea"],
  casa_condominio: ["Casa", "Casa de Condomínio", "Térrea"],
  casa_vila: ["Casa", "Casa de Vila", "Térrea"],
  sobrado: ["Casa", "Casa Padrão", "Sobrado/Duplex"],
  terreno: ["Terreno", "Terreno Padrão", "Padrão"],
  lote_condominio: ["Terreno", "Loteamento/Condomínio", "Padrão"],
  chacara: ["Rural", "Chácara", "Padrão"],
  sitio_fazenda: ["Rural", "Sítio", "Padrão"],
  sala_comercial: ["Comercial/Industrial", "Conjunto Comercial/Sala", "Padrão"],
  consultorio: ["Comercial/Industrial", "Conjunto Comercial/Sala", "Padrão"],
  andar_corporativo: ["Comercial/Industrial", "Conjunto Comercial/Sala", "Padrão"],
  loja: ["Comercial/Industrial", "Loja/Salão", "Padrão"],
  imovel_comercial: ["Comercial/Industrial", "Casa Comercial", "Padrão"],
  galpao: ["Comercial/Industrial", "Galpão/Depósito/Armazém", "Padrão"],
  predio: ["Comercial/Industrial", "Prédio Inteiro", "Padrão"],
  garagem: ["Comercial/Industrial", "Box/Garagem", "Padrão"],
  hotel_pousada: ["Comercial/Industrial", "Pousada/Chalé", "Padrão"],
};

/** Item da ficha → característica (0/1) do padrão clássico. */
const ZAP_FEATURES: Record<string, string> = {
  "Escritório": "Escritorio",
  "Imóvel de esquina": "Esquina",
  "Ar-condicionado": "ArCondicionado",
  Hidromassagem: "Hidromassagem",
  Jardim: "Jardim",
  Churrasqueira: "Churrasqueira",
  Lareira: "Lareira",
  Piscina: "Piscina",
  "Piscina privativa": "Piscina",
  Quintal: "Quintal",
  Sauna: "Sauna",
  "Área de serviço": "AreaServico",
  "Vigilância / ronda": "SegurancaInterna",
  "Câmeras de segurança": "SegurancaInterna",
  Playground: "Playground",
  "Quadra poliesportiva": "QuadraPoliEsportiva",
  "Quadra esportiva": "QuadraPoliEsportiva",
  Academia: "SalaGinastica",
  "Salão de jogos": "SalaoJogos",
  Despensa: "Despensa",
  Interfone: "Interfone",
  Mobiliado: "Mobiliado",
  "Quadra de tênis": "QuadraTenis",
  "Portaria 24h": "Acesso24Horas",
  "Salão de festas": "SalaoFestas",
  "Armário na cozinha": "ArmarioCozinha",
  "Armário embutido no quarto": "ArmarioEmbutido",
  "Armários planejados": "ArmarioEmbutido",
  Closet: "Closet",
};

const ZAP_GUARANTEES: Record<keyof typeof RENT_GUARANTEES, string> = {
  caucao: "DepositoDeSeguranca",
  fiador: "Fiador",
  carta_fianca: "CartaFianca",
  seguro_fianca: "SeguroFianca",
  titulo_capitalizacao: "TituloDeCapitalizacao",
};

function int(v: number | null) {
  return v == null ? null : Math.round(v);
}

function imovel(p: PublicProperty) {
  const [tipo, subtipo, categoria] = ZAP_TYPES[p.type] ?? ZAP_TYPES.apartamento;
  const isLand = tipo === "Terreno" || tipo === "Rural" || subtipo === "Galpão/Depósito/Armazém";
  const flags = [...new Set(p.features.map((f) => ZAP_FEATURES[f]).filter(Boolean))];
  const guarantees =
    p.purpose === "venda"
      ? []
      : p.rent_guarantees.map((g) => ZAP_GUARANTEES[g as keyof typeof ZAP_GUARANTEES]).filter(Boolean);
  const youtube = p.video_url && /youtu\.?be/.test(p.video_url) ? p.video_url : null;

  return [
    "<Imovel>",
    tag("CodigoImovel", p.code),
    `<TituloImovel>${cdata(p.title.trim().slice(0, 100))}</TituloImovel>`,
    tag("TipoImovel", tipo),
    tag("SubTipoImovel", subtipo),
    tag("CategoriaImovel", categoria),
    tag("Estado", p.state?.toUpperCase()),
    `<Cidade>${cdata(p.city)}</Cidade>`,
    `<Bairro>${cdata(p.neighborhood)}</Bairro>`,
    p.street ? `<Endereco>${cdata(p.street)}</Endereco>` : "",
    p.street ? tag("Numero", p.number) : "",
    tag("CEP", p.zip?.replace(/\D/g, "")),
    tag("Latitude", p.latitude),
    tag("Longitude", p.longitude),
    p.purpose !== "locacao" ? tag("PrecoVenda", int(p.sale_price)) : "",
    p.purpose !== "venda" ? tag("PrecoAluguel", int(p.rent_price)) : "",
    tag("PrecoCondominio", int(p.condo_fee)),
    tag("IPTU", int(p.iptu)),
    p.area_useful && !isLand ? tag("AreaUtil", int(p.area_useful)) : "",
    tag("AreaTotal", int(p.area_total ?? (isLand ? null : p.area_useful))),
    tag("QtdDormitorios", p.bedrooms),
    tag("QtdSuites", p.suites),
    tag("QtdBanheiros", p.bathrooms),
    tag("QtdVagas", p.parking),
    tag("AnoConstrucao", p.year_built),
    p.features.includes("Elevador") ? tag("QtdElevador", 1) : "",
    ...flags.map((f) => tag(f, 1)),
    ...guarantees.map((g) => tag(g, 1)),
    tag("TipoOferta", 1),
    `<Observacao>${cdata((p.description ?? "").trim().slice(0, 3000))}</Observacao>`,
    p.virtual_tour_url?.startsWith("https://") ? tag("LinkTourVirtual", p.virtual_tour_url) : "",
    "<Fotos>",
    ...p.photos
      .slice(0, 50)
      .map((ph, i) => `<Foto><URLArquivo>${esc(ph.url)}</URLArquivo><Principal>${i === 0 ? 1 : 0}</Principal></Foto>`),
    "</Fotos>",
    youtube ? `<Videos><Video><Url>${cdata(youtube)}</Url></Video></Videos>` : "",
    "</Imovel>",
  ].join("");
}

export async function GET() {
  const properties = (await listPublicProperties()).filter(
    (p) => p.status === "ativo" && p.publish_portals && portalIssues(p).length === 0,
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!-- ${esc(brand.name)} -->
<Carga xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<Imoveis>
${properties.map(imovel).join("\n")}
</Imoveis>
</Carga>
`;
  return xmlResponse(xml);
}
