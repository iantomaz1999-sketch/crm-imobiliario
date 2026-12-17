const UN = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze",
  "catorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const DEZ = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const CEN = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos",
  "novecentos"];

function upTo999(n: number) {
  if (n === 100) return "cem";
  const c = Math.floor(n / 100);
  const r = n % 100;
  const parts: string[] = [];
  if (c) parts.push(CEN[c]);
  if (r) {
    if (r < 20) parts.push(UN[r]);
    else parts.push(DEZ[Math.floor(r / 10)] + (r % 10 ? ` e ${UN[r % 10]}` : ""));
  }
  return parts.join(" e ");
}

function integer(n: number) {
  if (n === 0) return "zero";
  const groups: number[] = [];
  while (n) {
    groups.push(n % 1000);
    n = Math.floor(n / 1000);
  }
  const names: [string, string][] = [["", ""], ["mil", "mil"], ["milhão", "milhões"], ["bilhão", "bilhões"]];
  const parts: { txt: string; g: number; i: number }[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (!g) continue;
    let txt = i === 1 && g === 1 ? "mil" : upTo999(g);
    if (i && !(i === 1 && g === 1)) txt += ` ${g === 1 ? names[i][0] : names[i][1]}`;
    parts.push({ txt, g, i });
  }
  let out = parts[0].txt;
  parts.slice(1).forEach(({ txt, g, i }, idx) => {
    const last = idx === parts.length - 2;
    // "e" antes do último grupo quando ele é menor que 100 ou centena redonda
    if (last && (g < 100 || g % 100 === 0)) out += ` e ${txt}`;
    else out += i ? `, ${txt}` : ` ${txt}`;
  });
  return out;
}

/** Valor em reais por extenso: 455000 → "quatrocentos e cinquenta e cinco mil reais". */
export function extensoReais(v: number) {
  const rounded = Math.round(v * 100) / 100;
  const int = Math.floor(rounded);
  const cents = Math.round((rounded - int) * 100);
  const parts: string[] = [];
  if (int) {
    let t = integer(int);
    if (int % 1_000_000 === 0) t += " de";
    parts.push(`${t} ${int === 1 ? "real" : "reais"}`);
  }
  if (cents) parts.push(`${integer(cents)} ${cents === 1 ? "centavo" : "centavos"}`);
  return parts.length ? parts.join(" e ") : "zero real";
}
