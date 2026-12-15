import Link from "next/link";
import PrintButton from "@/components/print-button";
import PropertySheet from "@/components/property-sheet";

export default function BlankSheetPage() {
  return (
    <div className="space-y-3 py-4 print:py-0">
      <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 print:hidden">
        <Link href="/imoveis" className="text-sm text-slate-500 hover:underline">← Imóveis</Link>
        <p className="text-sm text-slate-500">Para levar na captação e preencher com o proprietário.</p>
        <div className="ml-auto">
          <PrintButton />
        </div>
      </div>
      <PropertySheet />
    </div>
  );
}
