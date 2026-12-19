"use client";

import { useState } from "react";
import { moneyInputValue } from "@/lib/format";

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
};

/** Campo de valor em reais no formato brasileiro (ex.: 200.000,00). */
export default function MoneyInput({ defaultValue, className = "input", placeholder = "0,00", ...rest }: Props) {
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
        onChange={(e) => setValue(mask(e.target.value))}
      />
    </div>
  );
}
