import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import AiForm from "./ai-form";

export default async function AiListingPage({ params }: PageProps<"/imoveis/[id]/anuncio-ia">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const { data: p } = await supabase.from("properties").select("id, code, title").eq("id", id).maybeSingle();
  if (!p) notFound();
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <div>
        <Link href={`/imoveis/${id}`} className="text-sm text-slate-500 hover:underline">← {p.code} · {p.title}</Link>
        <h1 className="text-xl font-semibold">Anúncio com IA</h1>
        <p className="text-sm text-slate-600">
          A IA escreve os textos a partir da ficha do imóvel. Quanto mais completa a ficha, melhor o anúncio.
        </p>
      </div>
      <AiForm id={id} />
    </div>
  );
}
