import { brand } from "@/lib/brand";

export type TemplateVars = {
  nome?: string | null;
  imovel?: string | null;
  link?: string | null;
  data?: string | null;
};

/** Troca {nome}, {imovel}, {link}, {data}, {corretor} e {sobre_imovel} pelo valor real. */
export function fillTemplate(body: string, v: TemplateVars) {
  const first = (v.nome ?? "").trim().split(/\s+/)[0] ?? "";
  const map: Record<string, string> = {
    nome: first,
    imovel: v.imovel ?? "",
    link: v.link ?? "",
    data: v.data ?? "",
    corretor: brand.shortName,
    sobre_imovel: v.imovel ? ` sobre o imóvel ${v.imovel}` : "",
  };
  return body
    .replace(/\{(\w+)\}/g, (m, k: string) => (k in map ? map[k] : m))
    .replace(/[ \t]+([,.!?])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export const TEMPLATE_HELP = "Use {nome}, {imovel}, {link}, {data}, {corretor} ou {sobre_imovel} no texto.";
