/**
 * Cálculo da avaliação pelo Método Comparativo Direto de Dados de Mercado, tratamento por fatores
 * (base de conhecimento, seções 6.3, 7, 8.1, 8.2 e 14):
 * oferta → idade e conservação (Ross-Heidecke) → demais fatores → R$/m² → saneamento → média → × área.
 */
import {
  CONSISTENCY,
  STREET_LEVEL,
  TOPOGRAPHY,
  rhRow,
  rossHeidecke,
  t80,
  type Conservation,
} from "./tables";

export type Method = "direto" | "terreno_mais_construcao" | "terreno_de_edificados";
export type AgeCriterion = "diferenca" | "razao" | "nenhum";
export type Sanitize = "media30" | "chauvenet" | "nenhum";

export type ExtraFactor = { name: string; subject: number; comp: number };

export type SubjectInput = {
  isLand: boolean;
  area: number | null; // área usada no cálculo (construída/privativa; terreno se for lote ou método por terreno)
  builtArea: number | null;
  age: number | null;
  conservation: Conservation | null;
  life: number | null; // vida útil (anos); no método "terreno de edificados" vale para a construção dos referenciais
  topography: string | null;
  streetLevel: string | null;
  consistency: string | null;
};

export type ComparableInput = {
  id: string;
  label: string;
  area: number | null;
  landArea: number | null;
  builtArea: number | null;
  age: number | null;
  conservation: Conservation | null;
  topography: string | null;
  streetLevel: string | null;
  consistency: string | null;
  extraFactors: ExtraFactor[];
  price: number;
  nature: "oferta" | "transacao";
  excluded: boolean;
};

export type Params = {
  method: Method;
  offerDiscount: number; // %
  ageCriterion: AgeCriterion;
  sanitize: Sanitize;
  cubValue: number | null;
  fundItem1: number;
  fundItem3: number;
  adoptedValue: number | null;
};

export type FactorApplied = { name: string; f: number };

export type Row = {
  id: string;
  label: string;
  price: number;
  fOffer: number;
  ageDiff: number | null; // anos (avaliando − referencial)
  agePct: number | null; // % de vida útil
  ageRow: number | null; // linha da tabela
  k: number | null; // K (%)
  fAge: number;
  construction: number | null; // construção depreciada subtraída (método terreno de edificados)
  factors: FactorApplied[];
  homogenized: number | null; // preço homogeneizado
  areaUsed: number | null;
  unit: number | null; // R$/m² homogeneizado
  combined: number; // conjunto de fatores
  status: "usado" | "saneado" | "excluido" | "invalido";
  reason?: string;
};

export type Result = {
  rows: Row[];
  nTotal: number;
  nUsed: number;
  mean: number | null;
  sd: number | null;
  cv: number | null; // %
  ic80: { min: number; max: number; amplitude: number } | null; // amplitude em % da média
  precision: "III" | "II" | "I" | "—";
  fund: { items: [number, number, number, number]; points: number; grade: "III" | "II" | "I" | "—" };
  construction: { newCost: number; k: number; agePct: number; row: number; depreciated: number } | null;
  landValue: number | null;
  calculated: number | null;
  range: { min: number; max: number } | null; // campo de arbítrio ±15%
  suggested: number | null; // arredondamento sugerido (< 0,5%)
  adopted: number | null;
  roundingPct: number | null;
  alerts: string[];
};

const fmt = (n: number, d = 2) => n.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });

/** Fator do avaliando ÷ fator do referencial: "qual seria o preço do referencial com a característica do avaliando?" */
function relative(table: Record<string, { label: string; f: number }>, subject: string | null, comp: string | null) {
  if (!subject || !comp || !table[subject] || !table[comp]) return null;
  const f = table[subject].f / table[comp].f;
  return Math.abs(f - 1) < 1e-9 ? null : { f, label: `${table[comp].label} → ${table[subject].label}` };
}

/** Inversa da normal padrão (Acklam), para o critério de Chauvenet. */
function invNorm(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425;
  if (p < pl) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - pl) return -invNorm(1 - p);
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
    (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/** Valor crítico de Chauvenet para n dados (n=5 → 1,65; n=10 → 1,96). */
export const chauvenetCritical = (n: number) => invNorm(1 - 1 / (4 * n));

function stats(values: number[]) {
  const n = values.length;
  const mean = values.reduce((s, v) => s + v, 0) / n;
  const sd = n > 1 ? Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1)) : 0;
  return { n, mean, sd };
}

/** Arredondamento para apresentação: o maior "degrau" que muda o valor em menos de 0,5%. */
export function suggestRounding(v: number) {
  for (const step of [100000, 50000, 10000, 5000, 1000, 500, 100, 50, 10, 5, 1]) {
    const r = Math.round(v / step) * step;
    if (r > 0 && Math.abs(r - v) / v < 0.005) return r;
  }
  return Math.round(v * 100) / 100;
}

export function calculate(subject: SubjectInput, comps: ComparableInput[], p: Params): Result {
  const alerts: string[] = [];
  const useAge = p.method === "direto" && !subject.isLand && p.ageCriterion !== "nenhum";
  const life = subject.life && subject.life > 0 ? subject.life : null;

  if (useAge && subject.age == null) alerts.push("Informe a idade do avaliando para homogeneizar por idade e conservação.");
  if (useAge && !life) alerts.push("Informe a vida útil para homogeneizar por idade e conservação.");
  if (p.method !== "direto" && !(p.cubValue && p.cubValue > 0))
    alerts.push("Informe o CUB/m² para separar terreno e construção.");

  const rows: Row[] = comps.map((c) => {
    const base: Row = {
      id: c.id,
      label: c.label,
      price: c.price,
      fOffer: 1,
      ageDiff: null,
      agePct: null,
      ageRow: null,
      k: null,
      fAge: 1,
      construction: null,
      factors: [],
      homogenized: null,
      areaUsed: null,
      unit: null,
      combined: 1,
      status: "usado",
    };
    if (c.excluded) return { ...base, status: "excluido", reason: "tirado da amostra" };
    const fOffer = c.nature === "oferta" ? 1 - p.offerDiscount / 100 : 1;
    let value = c.price * fOffer;

    // Idade e conservação
    let fAge = 1;
    let ageDiff: number | null = null, agePct: number | null = null, ageRow: number | null = null, k: number | null = null;
    if (useAge && life && subject.age != null && c.age != null) {
      ageDiff = subject.age - c.age;
      if (p.ageCriterion === "diferenca") {
        if (ageDiff !== 0) {
          agePct = (Math.abs(ageDiff) / life) * 100;
          ageRow = rhRow(agePct);
          k = rossHeidecke(agePct, c.conservation ?? subject.conservation);
          // Referencial mais novo → vale menos com a idade do avaliando; mais velho → vale mais
          fAge = ageDiff > 0 ? 1 - k / 100 : 1 / (1 - k / 100);
        }
      } else {
        const kS = rossHeidecke((subject.age / life) * 100, subject.conservation);
        const kR = rossHeidecke((c.age / life) * 100, c.conservation ?? subject.conservation);
        agePct = (Math.abs(ageDiff) / life) * 100;
        k = kR;
        fAge = (1 - kS / 100) / (1 - kR / 100);
      }
    } else if (useAge && c.age == null) {
      base.reason = "sem idade: não homogeneizado por idade";
    }
    value *= fAge;

    // Terreno a partir de referencial edificado: tira a construção depreciada
    let construction: number | null = null;
    if (p.method === "terreno_de_edificados" && p.cubValue && c.builtArea) {
      const pct = life && c.age != null ? (c.age / life) * 100 : 0;
      const kc = rossHeidecke(pct, c.conservation);
      construction = c.builtArea * p.cubValue * (1 - kc / 100);
      value -= construction;
    }

    // Demais fatores
    const factors: FactorApplied[] = [];
    const topo = relative(TOPOGRAPHY, subject.topography, c.topography);
    if (topo) factors.push({ name: `Topografia (${topo.label})`, f: topo.f });
    const lvl = relative(STREET_LEVEL, subject.streetLevel, c.streetLevel);
    if (lvl) factors.push({ name: `Nível (${lvl.label})`, f: lvl.f });
    const cons = relative(CONSISTENCY, subject.consistency, c.consistency);
    if (cons) factors.push({ name: `Consistência (${cons.label})`, f: cons.f });
    for (const x of c.extraFactors) {
      if (x.subject > 0 && x.comp > 0 && x.subject !== x.comp) factors.push({ name: x.name || "Outro fator", f: x.subject / x.comp });
    }
    const fOthers = factors.reduce((s, x) => s * x.f, 1);
    value *= fOthers;

    const areaUsed = p.method === "direto" ? c.area : (c.landArea ?? c.area);
    const combined = fOffer * fAge * fOthers;
    const row: Row = { ...base, fOffer, ageDiff, agePct, ageRow, k, fAge, construction, factors, homogenized: value, areaUsed, combined };
    if (!areaUsed || areaUsed <= 0) return { ...row, status: "invalido", reason: "sem área" };
    if (value <= 0) return { ...row, status: "invalido", reason: "valor homogeneizado negativo" };
    return { ...row, unit: value / areaUsed };
  });

  // Saneamento
  const used = () => rows.filter((r) => r.status === "usado");
  if (p.sanitize === "media30") {
    for (let i = 0; i < 20; i++) {
      const u = used();
      if (u.length < 2) break;
      const { mean } = stats(u.map((r) => r.unit!));
      const out = u.filter((r) => Math.abs(r.unit! - mean) > 0.3 * mean);
      if (!out.length) break;
      out.forEach((r) => {
        r.status = "saneado";
        r.reason = `fora da média ± 30% (média ${fmt(mean)})`;
      });
    }
  } else if (p.sanitize === "chauvenet") {
    for (let i = 0; i < 20; i++) {
      const u = used();
      if (u.length < 3) break;
      const { mean, sd } = stats(u.map((r) => r.unit!));
      if (!(sd > 0)) break;
      const crit = chauvenetCritical(u.length);
      const worst = u.reduce((a, b) => (Math.abs(b.unit! - mean) > Math.abs(a.unit! - mean) ? b : a));
      const z = Math.abs(worst.unit! - mean) / sd;
      if (z <= crit) break;
      worst.status = "saneado";
      worst.reason = `Chauvenet: desvio ${fmt(z)} > crítico ${fmt(crit)} (n = ${u.length})`;
    }
  }

  const u = used();
  const nUsed = u.length;
  const nTotal = rows.filter((r) => r.status !== "excluido").length;
  let mean: number | null = null, sd: number | null = null, cv: number | null = null;
  let ic80: Result["ic80"] = null;
  if (nUsed) {
    const s = stats(u.map((r) => r.unit!));
    mean = s.mean;
    sd = s.sd;
    cv = s.mean ? (s.sd / s.mean) * 100 : null;
    if (nUsed >= 2) {
      const half = (t80(nUsed - 1) * s.sd) / Math.sqrt(nUsed);
      ic80 = { min: s.mean - half, max: s.mean + half, amplitude: ((2 * half) / s.mean) * 100 };
    }
  }

  const precision: Result["precision"] = !ic80
    ? "—"
    : ic80.amplitude <= 30 ? "III" : ic80.amplitude <= 40 ? "II" : ic80.amplitude <= 50 ? "I" : "—";

  // Grau de fundamentação (tratamento por fatores, NBR 14653-2, Tabela 3)
  const item2 = nUsed >= 12 ? 3 : nUsed >= 5 ? 2 : nUsed >= 3 ? 1 : 0;
  const lo = u.length ? Math.min(...u.map((r) => r.combined)) : 1;
  const hi = u.length ? Math.max(...u.map((r) => r.combined)) : 1;
  const item4 = lo >= 0.8 && hi <= 1.25 ? 3 : lo >= 0.5 && hi <= 2 ? 2 : lo >= 0.4 && hi <= 2.5 ? 1 : 0;
  const items: [number, number, number, number] = [p.fundItem1, item2, p.fundItem3, item4];
  const points = items.reduce((s, x) => s + x, 0);
  const grade: Result["fund"]["grade"] =
    points >= 10 && item2 === 3 && item4 === 3 && p.fundItem1 >= 2 && p.fundItem3 >= 2
      ? "III"
      : points >= 6 && item2 >= 2 && item4 >= 2 && p.fundItem1 >= 1 && p.fundItem3 >= 1
        ? "II"
        : items.every((x) => x >= 1) ? "I" : "—";

  // Valor
  let construction: Result["construction"] = null;
  let landValue: number | null = null;
  let calculated: number | null = null;
  if (mean != null && subject.area) {
    calculated = mean * subject.area;
    if (p.method === "terreno_mais_construcao") {
      landValue = calculated;
      if (p.cubValue && subject.builtArea) {
        const agePct = life && subject.age != null ? (subject.age / life) * 100 : 0;
        const k = rossHeidecke(agePct, subject.conservation);
        const newCost = subject.builtArea * p.cubValue;
        construction = { newCost, k, agePct, row: rhRow(agePct), depreciated: newCost * (1 - k / 100) };
        calculated += construction.depreciated;
      } else {
        alerts.push("Informe a área construída e o CUB para somar a construção ao terreno.");
      }
    }
  } else if (mean != null) {
    alerts.push("Informe a área do avaliando para calcular o valor.");
  }

  const range = calculated ? { min: calculated * 0.85, max: calculated * 1.15 } : null;
  const suggested = calculated ? suggestRounding(calculated) : null;
  const adopted = p.adoptedValue ?? suggested;
  const roundingPct = calculated && adopted ? (Math.abs(adopted - calculated) / calculated) * 100 : null;

  if (nTotal && nUsed < 3) alerts.push(`Só ${nUsed} dado(s) na amostra: o mínimo é 3 (ideal 5 ou mais).`);
  if (cv != null && cv > 20) alerts.push(`Coeficiente de variação de ${fmt(cv, 1)}%: acima de 20%, revise a amostra.`);
  for (const r of u) {
    if (r.combined < 0.5 || r.combined > 2) alerts.push(`${r.label}: conjunto de fatores ${fmt(r.combined, 3)} fora de 0,50 a 2,00.`);
    for (const f of [{ name: "Idade/conservação", f: r.fAge }, ...r.factors])
      if (f.f !== 1 && (f.f < 0.8 || f.f > 1.25)) alerts.push(`${r.label}: fator ${f.name} = ${fmt(f.f, 3)} fora de 0,80 a 1,25.`);
    if (subject.area && r.areaUsed && p.method === "direto" && Math.abs(r.areaUsed - subject.area) / subject.area > 0.3)
      alerts.push(`${r.label}: área ${fmt(r.areaUsed, 0)} m² difere mais de 30% da do avaliando.`);
  }
  if (range && adopted && (adopted < range.min || adopted > range.max))
    alerts.push("O valor adotado está fora do campo de arbítrio (±15%): justifique no laudo.");
  if (roundingPct != null && roundingPct >= 0.5 && adopted && range && adopted >= range.min && adopted <= range.max)
    alerts.push(`Diferença de ${fmt(roundingPct)}% entre o valor adotado e o calculado: o arredondamento deve ficar abaixo de 0,5% (ou justifique pelo campo de arbítrio).`);

  return {
    rows,
    nTotal,
    nUsed,
    mean,
    sd,
    cv,
    ic80,
    precision,
    fund: { items, points, grade },
    construction,
    landValue,
    calculated,
    range,
    suggested,
    adopted,
    roundingPct,
    alerts,
  };
}
