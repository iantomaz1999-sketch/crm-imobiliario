const BRL = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formata em reais no padrão brasileiro: 200000 → "R$ 200.000,00". */
export function brl(n: number | null | undefined) {
  if (n == null || !Number.isFinite(Number(n))) return null;
  // Intl usa espaço fino não separável depois de "R$"; troca por espaço comum para não quebrar textos copiados.
  return BRL.format(Number(n)).replace(/\u00a0/g, " ");
}

/** Número no formato do campo de valor: 200000 → "200.000,00". */
export function moneyInputValue(n: number | null | undefined) {
  if (n == null || !Number.isFinite(Number(n))) return "";
  return Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Converte um valor digitado em reais em número.
 * Aceita o formato brasileiro ("200.000", "200.000,00", "R$ 1.500,50"),
 * só dígitos ("200000") e decimal com ponto ("450000.50").
 * Sem vírgula, ponto seguido de exatamente 3 dígitos é milhar ("200.000" = 200 mil).
 */
export function parseMoney(v: string | null | undefined) {
  if (v == null) return null;
  let s = String(v).replace(/[^\d.,-]/g, "");
  if (!s || !/\d/.test(s)) return null;
  if (s.includes(",")) {
    s = s.replace(/\./g, "").replace(",", ".").replace(/,/g, "");
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, "");
  } else if ((s.match(/\./g) ?? []).length > 1) {
    s = s.replace(/\./g, "");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function whatsappLink(phone: string, text?: string) {
  const digits = phone.replace(/\D/g, "");
  const full = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${full}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
