/** Dados da marca usados no CRM e no portal. */
export const brand = {
  name: process.env.NEXT_PUBLIC_NOME_IMOBILIARIA ?? "Ian Tomaz",
  shortName: "Ian Tomaz",
  tagline: "Corretor de Imóveis",
  creci: "CRECI 302853-F",
  /** Caminho da logo em /public (ex.: "/logo.png"). Deixe null para usar o monograma. */
  logo: null as string | null,
  /** Versão clara da logo, para fundos escuros. Se null, usa `logo`. */
  logoLight: null as string | null,
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_CONTATO ?? "",
  instagram: "",
};
