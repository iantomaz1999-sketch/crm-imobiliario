"use client";

import { useState } from "react";
import { moneyInputValue, parseMoney } from "@/lib/format";

/** Formata enquanto digita: milhar com ponto, centavos depois da vírgula (até 2 casas). */
function mask(raw: string) {
  const cleaned = raw.replace(/[^\d,]/g, "");
  const comma = cleaned.indexOf(",");
  const intDigits = (comma >= 0 ? cleaned.slice(0, comma) : cleaned).replace(/^0+(?=\d)/, "");
  const intPart = intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (comma < 0) return intPart;
  const dec = cleaned.slice(comma + 1).replace(/,/g, "").slice(0, 2);
  return `${intPart || "0"},${dec}`;
}

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "defaultValue" | "value" | "onChange" | "type"> & {
  name: string;
  defaultValue?: number | string | null;
  /** Avisado a cada tecla com o texto já formatado (ex.: "200.000,00"). */
  onValueChange?: (value: string) => void;
};

/**
 * Teclados com ponto decimal (celular em inglês, teclado numérico do computador):
 * o ponto que a pessoa acabou de digitar vira vírgula, já que o ponto de milhar
 * é colocado sozinho pela máscara.
 */
function typedDotAsComma(next: string, prev: string) {
  if (next.length !== prev.length + 1 || next.includes(",")) return next;
  const i = [...next].findIndex((ch, k) => ch !== prev[k]);
  return i >= 0 && next[i] === "." ? `${next.slice(0, i)},${next.slice(i + 1)}` : next;
}

/** Campo de valor em reais no formato brasileiro (ex.: 200.000,00). */
export default function MoneyInput({ defaultValue, className = "input", placeholder = "0,00", onValueChange, ...rest }: Props) {
  const initial =
    defaultValue == null || defaultValue === ""
      ? ""
      : typeof defaultValue === "number"
        ? moneyInputValue(defaultValue)
        : Number.isFinite(Number(defaultValue))
          ? moneyInputValue(Number(defaultValue))
          : String(defaultValue);
  const [value, setValue] = useState(initial);
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
      <input
        {...rest}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        className={className}
        style={{ paddingLeft: "2.5rem", ...rest.style }}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          const raw = e.target.value;
          // Colou um valor inteiro (ex.: "450000.50" ou "R$ 200.000,00"): interpreta e formata.
          const pasted = raw.length - value.length > 1 ? parseMoney(raw) : null;
          const next = pasted != null ? moneyInputValue(pasted) : mask(typedDotAsComma(raw, value));
          setValue(next);
          onValueChange?.(next);
        }}
      />
    </div>
  );
}
