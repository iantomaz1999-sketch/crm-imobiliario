export type FinanceInput = {
  price: number;
  down: number;
  annualRate: number; // % ao ano, ex.: 11.5
  months: number;
  system: "sac" | "price";
};

export type FinanceResult = {
  financed: number;
  monthlyRate: number; // fração ao mês
  first: number;
  last: number;
  total: number;
  interest: number;
  minIncome: number; // renda para a 1ª parcela caber em 30%
};

/** Simulação simples de financiamento (sem seguros e taxas do banco). */
export function simulate({ price, down, annualRate, months, system }: FinanceInput): FinanceResult | null {
  const financed = price - down;
  if (!(financed > 0) || !(months > 0) || !(annualRate >= 0)) return null;
  const i = Math.pow(1 + annualRate / 100, 1 / 12) - 1;
  let first: number, last: number, total: number;
  if (system === "price") {
    const p = i === 0 ? financed / months : (financed * i) / (1 - Math.pow(1 + i, -months));
    first = last = p;
    total = p * months;
  } else {
    const amort = financed / months;
    first = amort + financed * i;
    last = amort + amort * i;
    total = financed + (i * financed * (months + 1)) / 2;
  }
  return { financed, monthlyRate: i, first, last, total, interest: total - financed, minIncome: first / 0.3 };
}

/** Mediana e quartis de uma lista de números. */
export function quartiles(values: number[]) {
  const v = [...values].sort((a, b) => a - b);
  const at = (q: number) => {
    const pos = (v.length - 1) * q;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return v[lo] + (v[hi] - v[lo]) * (pos - lo);
  };
  return { p25: at(0.25), median: at(0.5), p75: at(0.75) };
}
