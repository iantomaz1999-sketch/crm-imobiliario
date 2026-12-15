import type { Funnel } from "@/lib/types";

/** O funil é de captação de proprietários? */
export function isCaptacao(f: Pick<Funnel, "name" | "segment"> | null | undefined) {
  if (!f) return false;
  const t = `${f.segment ?? ""} ${f.name}`
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
  return t.includes("captac");
}

export type AuthorizationState = { label: string; tone: "ok" | "warn" | "bad" | "none"; days: number | null };

/** Situação da autorização de venda/locação do imóvel. */
export function authorizationState(until: string | null, today: string): AuthorizationState {
  if (!until) return { label: "Sem autorização", tone: "none", days: null };
  const days = Math.round((Date.parse(until) - Date.parse(today)) / 86_400_000);
  if (days < 0) return { label: `Vencida há ${-days} dia(s)`, tone: "bad", days };
  if (days <= 30) return { label: days === 0 ? "Vence hoje" : `Vence em ${days} dia(s)`, tone: "warn", days };
  return { label: `Válida até ${until.split("-").reverse().join("/")}`, tone: "ok", days };
}

/**
 * Daqui a quantos dias é o próximo aniversário de uma data (AAAA-MM-DD),
 * contando a partir de hoje (AAAA-MM-DD). Devolve também quantos anos completa.
 */
export function nextAnniversary(date: string, today: string) {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  const t = Date.UTC(ty, tm - 1, td);
  let year = ty;
  let next = Date.UTC(year, m - 1, d);
  if (next < t) next = Date.UTC(++year, m - 1, d);
  return { days: Math.round((next - t) / 86_400_000), years: year - y };
}
