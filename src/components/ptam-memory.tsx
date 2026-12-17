import type { Result } from "@/lib/ptam/calc";
import { money2, nf } from "@/lib/ptam/format";

/** Memória de cálculo da homogeneização (item 4.2.2 do PTAM). */
export default function PtamMemory({ result, landFromBuilt, unit = "m²" }: { result: Result; landFromBuilt?: boolean; unit?: string }) {
  return (
    <table className="w-full text-xs">
      <thead className="text-left text-slate-600">
        <tr className="border-b border-slate-300">
          <th className="py-1">Ref.</th>
          <th className="text-right">Preço</th>
          <th className="text-right">F. oferta</th>
          <th className="text-right">Δ idade / % vida</th>
          <th className="text-right">K (%)</th>
          <th className="text-right">F. idade</th>
          {landFromBuilt && <th className="text-right">Construção deprec.</th>}
          <th>Outros fatores</th>
          <th className="text-right">Conjunto</th>
          <th className="text-right">Preço homog.</th>
          <th className="text-right">Área</th>
          <th className="text-right">R$/{unit}</th>
          <th>Situação</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {result.rows.map((r) => (
          <tr key={r.id} className={r.status === "usado" ? "" : "text-slate-400"}>
            <td className="py-1 font-mono">{r.label}</td>
            <td className="text-right tabular-nums">{money2(r.price)}</td>
            <td className="text-right tabular-nums">{nf(r.fOffer, 2)}</td>
            <td className="text-right tabular-nums">
              {r.ageDiff == null ? "—" : `${r.ageDiff > 0 ? "+" : ""}${nf(r.ageDiff, 0)} a`}
              {r.agePct != null && ` / ${nf(r.agePct, 1)}%${r.ageRow ? ` → ${r.ageRow}` : ""}`}
            </td>
            <td className="text-right tabular-nums">{r.k == null ? "—" : nf(r.k, 2)}</td>
            <td className="text-right tabular-nums">{nf(r.fAge, 4)}</td>
            {landFromBuilt && <td className="text-right tabular-nums">{money2(r.construction)}</td>}
            <td>{r.factors.length ? r.factors.map((f) => `${f.name}: ${f.f < 1 ? "×" : "÷"} ${nf(f.f < 1 ? f.f : 1 / f.f, 2)}`).join("; ") : "—"}</td>
            <td className="text-right tabular-nums">{nf(r.combined, 3)}</td>
            <td className="text-right tabular-nums">{money2(r.homogenized)}</td>
            <td className="text-right tabular-nums">{nf(r.areaUsed, 2)}</td>
            <td className="text-right tabular-nums font-medium">{nf(r.unit, 2)}</td>
            <td title={r.reason}>{r.status === "usado" ? "usado" : `${r.status}${r.reason ? `: ${r.reason}` : ""}`}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
