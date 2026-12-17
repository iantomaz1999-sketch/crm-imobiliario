/**
 * Tabelas técnicas da avaliação (fonte: base de conhecimento do projeto de avaliação,
 * seções 7.2 e 7.3): Ross-Heidecke (Abunahman, 1999, com as erratas corrigidas pela fórmula),
 * vida útil por tipo e padrão (Abunahman, 1999) e fatores IBAPE/SP (2005).
 */

export const CONSERVATION = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;
export type Conservation = (typeof CONSERVATION)[number];

export const CONSERVATION_LABELS: Record<Conservation, string> = {
  A: "Novo",
  B: "Entre novo e regular",
  C: "Regular",
  D: "Entre regular e reparos simples",
  E: "Reparos simples",
  F: "Entre reparos simples e importantes",
  G: "Reparos importantes",
  H: "Entre reparos importantes e sem valor",
};

/** Linhas pares de % de vida útil (2 a 100); colunas A a H. K em %. */
const RH: Record<number, number[]> = {
  2: [1.02, 1.05, 3.51, 9.03, 18.9, 33.88, 53.1, 75.4],
  4: [2.08, 2.11, 4.55, 10.0, 19.8, 34.6, 53.6, 75.7],
  6: [3.18, 3.21, 5.62, 11.0, 20.7, 35.3, 54.1, 76.0],
  8: [4.32, 4.35, 6.73, 12.1, 21.6, 36.1, 54.6, 76.3],
  10: [5.5, 5.53, 7.88, 13.2, 22.6, 36.9, 55.2, 76.6],
  12: [6.72, 6.75, 9.07, 14.3, 23.6, 37.7, 55.8, 76.9],
  14: [7.98, 8.01, 10.3, 15.4, 24.6, 38.5, 56.4, 77.2],
  16: [9.28, 9.31, 11.6, 16.6, 25.7, 39.4, 57.0, 77.5],
  18: [10.6, 10.6, 12.9, 17.8, 26.8, 40.3, 57.6, 77.8],
  20: [12.0, 12.0, 14.2, 19.1, 27.9, 41.8, 58.3, 78.2],
  22: [13.4, 13.4, 15.6, 20.4, 29.1, 42.2, 59.0, 78.5],
  24: [14.9, 14.9, 17.0, 21.8, 30.3, 43.1, 59.6, 78.9],
  26: [16.4, 16.4, 18.5, 23.1, 31.5, 44.1, 60.4, 79.3],
  28: [17.9, 17.9, 20.0, 24.6, 32.8, 45.2, 61.1, 79.6],
  30: [19.5, 19.5, 21.5, 26.0, 34.1, 46.2, 61.8, 80.0],
  32: [21.1, 21.1, 23.1, 27.5, 35.4, 47.3, 62.6, 80.4],
  34: [22.8, 22.8, 24.7, 29.0, 36.8, 48.4, 63.4, 80.8],
  36: [24.5, 24.5, 26.4, 30.5, 38.1, 49.5, 64.2, 81.3],
  38: [26.2, 26.2, 28.1, 32.2, 39.6, 50.7, 65.0, 81.7],
  40: [28.0, 28.02, 29.9, 33.8, 41.0, 51.9, 65.9, 82.1],
  42: [29.9, 29.8, 31.6, 35.5, 42.5, 53.1, 66.7, 82.6],
  44: [31.7, 31.7, 33.4, 37.2, 44.0, 54.4, 67.6, 83.1],
  46: [33.6, 33.6, 35.2, 38.9, 45.6, 55.6, 68.5, 83.5],
  48: [35.6, 35.5, 37.1, 40.7, 47.2, 56.9, 69.4, 84.0],
  50: [37.5, 37.5, 39.1, 42.6, 48.8, 58.2, 70.4, 84.5],
  52: [39.5, 39.5, 41.04, 44.0, 50.5, 59.6, 71.3, 85.0],
  54: [41.6, 41.6, 43.0, 46.3, 52.1, 61.0, 72.3, 85.5],
  56: [43.7, 43.7, 45.1, 48.2, 53.9, 62.4, 73.3, 86.0],
  58: [45.8, 45.8, 47.2, 50.2, 55.6, 63.8, 74.3, 86.6],
  60: [48.0, 48.02, 49.3, 52.2, 57.4, 65.3, 75.3, 87.1],
  62: [50.2, 50.2, 51.5, 54.2, 59.2, 66.7, 76.4, 87.7],
  64: [52.5, 52.5, 53.7, 56.3, 61.1, 68.3, 77.5, 88.2],
  66: [54.8, 54.8, 55.9, 58.4, 62.96, 69.8, 78.6, 88.8],
  68: [57.1, 57.1, 58.2, 60.6, 64.9, 71.4, 79.7, 89.4],
  70: [59.5, 59.5, 60.5, 62.8, 66.8, 72.9, 80.8, 90.4],
  72: [62.2, 62.2, 62.9, 65.0, 68.8, 74.6, 81.9, 90.9],
  74: [64.4, 64.4, 65.3, 67.3, 70.8, 76.2, 83.1, 91.2],
  76: [66.9, 66.9, 67.7, 69.6, 72.9, 77.9, 84.3, 91.8],
  78: [69.4, 69.4, 70.19, 71.9, 74.9, 79.57, 85.5, 92.4],
  80: [72.0, 72.0, 72.7, 74.3, 77.1, 81.3, 86.7, 93.1],
  82: [74.6, 74.6, 75.3, 76.7, 79.2, 83.0, 88.0, 93.7],
  84: [77.3, 77.3, 77.8, 79.1, 81.4, 84.5, 89.2, 94.4],
  86: [80.0, 80.0, 80.5, 81.6, 83.6, 86.6, 90.5, 95.0],
  88: [82.7, 82.7, 83.2, 84.1, 85.8, 88.5, 91.8, 95.7],
  90: [85.5, 85.5, 85.9, 86.7, 88.1, 90.3, 93.1, 96.4],
  92: [88.3, 88.3, 88.6, 89.3, 90.4, 92.2, 94.5, 97.1],
  94: [91.2, 91.2, 91.4, 91.9, 92.8, 94.1, 95.8, 97.8],
  96: [94.1, 94.1, 94.2, 94.6, 95.1, 96.0, 97.2, 98.5],
  98: [97.0, 97.0, 97.1, 97.3, 97.6, 98.0, 98.0, 99.8],
  100: [100, 100, 100, 100, 100, 100, 100, 100],
};

/** Linha par da tabela mais próxima de um % de vida útil (33,33% → 34). 0 quando não há depreciação. */
export function rhRow(pctLife: number) {
  if (!(pctLife > 0)) return 0;
  return Math.min(100, Math.max(0, Math.round(pctLife / 2) * 2));
}

/** Coeficiente K (%) de Ross-Heidecke para um % de vida útil e um estado de conservação. */
export function rossHeidecke(pctLife: number, conservation: Conservation | null | undefined) {
  const row = rhRow(pctLife);
  const col = CONSERVATION.indexOf(conservation ?? "A");
  if (row === 0) {
    // Abaixo de 1% de vida: só a parcela de Heidecke (estado de conservação)
    return [0, 0.032, 2.52, 8.09, 18.1, 33.2, 52.6, 75.2][col < 0 ? 0 : col];
  }
  return RH[row][col < 0 ? 0 : col];
}

export const RH_ROWS = Object.keys(RH).map(Number);
export const rhTable = (row: number) => RH[row];

/** Padrões construtivos usados na tabela de vida útil. */
export const STANDARDS = ["rustico", "economico", "simples", "medio", "fino", "luxo"] as const;
export const STANDARD_LABELS: Record<string, string> = {
  rustico: "Rústico",
  economico: "Econômico",
  simples: "Simples",
  medio: "Médio",
  fino: "Fino",
  luxo: "Luxo",
};

/** Vida útil por tipo e padrão (Abunahman, 1999). */
export const LIFE_TABLE: { group: string; label: string; years: number }[] = [
  { group: "casa", label: "Casa econômica, simples ou média", years: 70 },
  { group: "casa", label: "Casa fina ou luxo", years: 60 },
  { group: "casa", label: "Casa rústica", years: 60 },
  { group: "casa", label: "Casa de madeira", years: 45 },
  { group: "apartamento", label: "Apartamento econômico, simples ou médio", years: 60 },
  { group: "apartamento", label: "Apartamento fino ou luxo", years: 50 },
  { group: "escritorio", label: "Escritório econômico ou simples", years: 70 },
  { group: "escritorio", label: "Escritório médio", years: 60 },
  { group: "escritorio", label: "Escritório fino ou luxo", years: 50 },
  { group: "loja", label: "Loja", years: 70 },
  { group: "galpao", label: "Galpão rústico ou simples", years: 60 },
  { group: "galpao", label: "Galpão médio ou superior", years: 80 },
  { group: "galpao", label: "Armazém", years: 75 },
  { group: "outros", label: "Fábrica", years: 50 },
  { group: "outros", label: "Hotel", years: 50 },
  { group: "outros", label: "Construções rurais", years: 60 },
];

const APARTMENT_TYPES = new Set(["apartamento", "cobertura", "studio", "kitnet", "flat"]);
const OFFICE_TYPES = new Set(["sala_comercial", "consultorio", "andar_corporativo", "predio"]);

/** Vida útil sugerida pelo tipo do imóvel (tipos do CRM) e pelo padrão construtivo. */
export function suggestedLife(type: string | null | undefined, standard: string | null | undefined) {
  const fine = standard === "fino" || standard === "luxo";
  const t = type ?? "";
  if (APARTMENT_TYPES.has(t)) return fine ? 50 : 60;
  if (OFFICE_TYPES.has(t)) return fine ? 50 : standard === "medio" ? 60 : 70;
  if (t === "loja" || t === "imovel_comercial") return 70;
  if (t === "galpao") return standard === "medio" || fine ? 80 : 60;
  if (t === "hotel_pousada") return 50;
  if (t === "chacara" || t === "sitio_fazenda") return 60;
  if (standard === "rustico") return 60;
  return fine ? 60 : 70;
}

/** Fatores de topografia (inclinação), IBAPE/SP 2005. */
export const TOPOGRAPHY: Record<string, { label: string; f: number }> = {
  plano: { label: "Plano", f: 1 },
  caido_5: { label: "Caído para os fundos até 5%", f: 0.95 },
  caido_10: { label: "Caído de 5% a 10%", f: 0.9 },
  caido_20: { label: "Caído de 10% a 20%", f: 0.8 },
  caido_mais: { label: "Caído mais de 20%", f: 0.7 },
  aclive_10: { label: "Aclive até 10%", f: 0.95 },
  aclive_20: { label: "Aclive de 10% a 20%", f: 0.9 },
  aclive_mais: { label: "Aclive mais de 20%", f: 0.85 },
};

/** Fatores de nível em relação à rua, IBAPE/SP 2005. */
export const STREET_LEVEL: Record<string, { label: string; f: number }> = {
  mesmo: { label: "No nível da rua", f: 1 },
  abaixo_1: { label: "Abaixo da rua até 1,00 m", f: 1 },
  abaixo_2_5: { label: "Abaixo da rua de 1,00 a 2,50 m", f: 0.9 },
  abaixo_4: { label: "Abaixo da rua de 2,50 a 4,00 m", f: 0.8 },
  acima_2: { label: "Acima da rua até 2,00 m", f: 1 },
  acima_4: { label: "Acima da rua de 2,00 a 4,00 m", f: 0.9 },
};

/** Fatores de consistência do terreno (água), IBAPE/SP 2005. */
export const CONSISTENCY: Record<string, { label: string; f: number }> = {
  seco: { label: "Seco", f: 1 },
  regiao_inundavel: { label: "Em região inundável", f: 0.9 },
  corrego: { label: "Contíguo a córrego", f: 0.8 },
  inundavel: { label: "Inundável (a água atinge o lote)", f: 0.7 },
  alagado: { label: "Permanentemente alagado", f: 0.6 },
};

/** t de Student bicaudal para 80% de confiança, por graus de liberdade. */
const T80 = [
  0, 3.078, 1.886, 1.638, 1.533, 1.476, 1.44, 1.415, 1.397, 1.383, 1.372, 1.363, 1.356, 1.35, 1.345, 1.341,
  1.337, 1.333, 1.33, 1.328, 1.325, 1.323, 1.321, 1.319, 1.318, 1.316, 1.315, 1.314, 1.313, 1.311, 1.31,
];
export function t80(df: number) {
  if (df < 1) return NaN;
  return df < T80.length ? T80[df] : df <= 60 ? 1.296 : 1.282;
}

/** Projetos-padrão do CUB (NBR 12721:2006) mais usados. */
export const CUB_STANDARDS = [
  "R1-B", "R1-N", "R1-A", "RP1Q", "PIS", "PP-B", "PP-N", "R8-B", "R8-N", "R8-A", "R16-N", "R16-A",
  "CSL-8-N", "CSL-8-A", "CSL-16-N", "CSL-16-A", "CAL-8-N", "CAL-8-A", "GI",
];
