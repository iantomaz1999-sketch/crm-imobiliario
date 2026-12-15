import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import PrintButton from "@/components/print-button";
import PropertySheet from "@/components/property-sheet";
import type { Property } from "@/lib/types";

export default async function PropertySheetPage({ params }: PageProps<"/imoveis/[id]/ficha">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const { data: property } = await supabase.from("properties").select("*").eq("id", id).maybeSingle<Property>();
  if (!property) notFound();
  return (
    <div className="space-y-3 py-4 print:py-0">
      <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 print:hidden">
        <Link href={`/imoveis/${id}`} className="text-sm text-slate-500 hover:underline">← Voltar ao imóvel</Link>
        <div className="ml-auto">
          <PrintButton />
        </div>
      </div>
      <PropertySheet property={property} />
    </div>
  );
}
