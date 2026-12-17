/**
 * Portais que recebem os imóveis por um link de feed XML, com o link que cada um usa
 * e o passo a passo para cadastrar. Mostrado em Configurações > Integrações.
 */

export type FeedFormat = "vrsync" | "zap-classico" | "chavesnamao";

export const FEED_PATHS: Record<FeedFormat, string> = {
  vrsync: "/feed/vrsync.xml",
  "zap-classico": "/feed/zap-classico.xml",
  chavesnamao: "/feed/chavesnamao.xml",
};

export const FEED_LABELS: Record<FeedFormat, string> = {
  vrsync: "VRSync (padrão atual do Grupo OLX)",
  "zap-classico": "ZAP clássico (padrão antigo de mercado)",
  chavesnamao: "Padrão próprio do Chaves na Mão",
};

export type PortalGuide = {
  name: string;
  site: string;
  format: FeedFormat;
  /** Link alternativo, caso o portal recuse o principal. */
  fallback?: FeedFormat;
  steps: string[];
  note?: string;
};

export const PORTAL_GUIDES: PortalGuide[] = [
  {
    name: "Imovelweb",
    site: "https://www.imovelweb.com.br",
    format: "zap-classico",
    fallback: "vrsync",
    steps: [
      "Contrate um plano de anunciante no Imovelweb (a integração só funciona com plano ativo).",
      "Entre na Central do Anunciante e vá em Imobiliária > Integração de Anúncios.",
      "Em Nome da Sucursal, coloque o nome da sua imobiliária. Em Sistema de integração, escreva Desenvolvedor próprio.",
      "Cole o link ao lado como URL de integração e salve. Os anúncios aparecem em até 24 horas.",
    ],
    note: "Se a Central não aceitar o link, envie os dois links (principal e alternativo) para integracao@imovelweb.com.br pedindo a ativação.",
  },
  {
    name: "Chaves na Mão",
    site: "https://www.chavesnamao.com.br",
    format: "chavesnamao",
    steps: [
      "Contrate um plano de imóveis no Chaves na Mão.",
      "Peça ao seu consultor (ou ao suporte, pelo painel do anunciante) a integração por XML e informe o link ao lado.",
      "Se o portal te passar um código de cliente, cadastre-o na Vercel na variável CHAVESNAMAO_CODIGO_CLIENTE e faça um novo deploy.",
      "Depois disso o portal lê o link sozinho e atualiza os anúncios.",
    ],
  },
  {
    name: "123i",
    site: "",
    format: "vrsync",
    fallback: "zap-classico",
    steps: [
      "Contrate o plano com o comercial do 123i.",
      "Envie o link ao lado por e-mail para o seu contato no 123i, pedindo a integração por XML.",
      "O portal guarda o link e passa a buscar as atualizações sozinho, sem precisar reenviar.",
    ],
  },
  {
    name: "Portal CRECI (portal imobiliário do CRECI)",
    site: "https://www.portalcreci.org.br",
    format: "zap-classico",
    steps: [
      "Entre na sua conta do Portal Imobiliário do CRECI.",
      "No menu Importações, cadastre um XML novo, escolha o formato ZAP (modelo antigo) e cole o link ao lado.",
    ],
  },
  {
    name: "SP Imóvel (e ZN, ZL, ZO, ZS, ABC e Litoral SP Imóvel)",
    site: "https://www.spimovel.com.br",
    format: "vrsync",
    steps: [
      "Contrate o plano e peça ao suporte do SP Imóvel a integração por XML no padrão VRSync.",
      "Informe o link ao lado. O mesmo link serve para todos os portais do grupo.",
    ],
  },
  {
    name: "Outros portais (ImovelGuide, portais regionais e de jornais)",
    site: "",
    format: "vrsync",
    fallback: "zap-classico",
    steps: [
      "Pergunte ao portal se ele aceita integração por XML e em qual padrão.",
      "Se aceitar VRSync, padrão Viva Real ou padrão ZAP/OLX, use o link principal ao lado.",
      "Se pedir o XML do ZAP antigo (raiz <Carga>) ou padrão de mercado, use o link alternativo.",
    ],
  },
];
