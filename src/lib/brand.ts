/** Dados da marca usados no CRM e no portal. */
export const brand = {
  name: process.env.NEXT_PUBLIC_NOME_IMOBILIARIA ?? "Ian Tomaz",
  shortName: "Ian Tomaz",
  tagline: "Corretor de Imóveis",
  creci: "CRECI 302853-F",
  /** Logo completa (texto preto) para fundos claros, em /public. */
  logo: "/logo.png",
  /** Logo completa (texto branco) para fundos escuros. */
  logoLight: "/logo-light.png",
  /** Só o desenho (casa e prédios), para espaços pequenos. */
  icon: "/logo-icon.png",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_CONTATO ?? "",
  instagram: "",
  /** E-mail de contato exigido pelos portais (ZAP, Viva Real, OLX). */
  email: process.env.CONTATO_EMAIL ?? "",
};
