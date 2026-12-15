"use client";

export default function PrintButton({ label = "Imprimir / salvar PDF" }: { label?: string }) {
  return (
    <button type="button" className="btn print:hidden" onClick={() => window.print()}>
      {label}
    </button>
  );
}
