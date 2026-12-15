import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import PropertyForm, { type OwnerDefaults } from "../property-form";

export default async function NewPropertyPage({ searchParams }: PageProps<"/imoveis/novo">) {
  const sp = await searchParams;
  let owner: OwnerDefaults | undefined;
  if (typeof sp.proprietario === "string") {
    // Vindo da captação: já preenche o proprietário com os dados do lead.
    const { supabase } = await requireUser();
    const { data } = await supabase
      .from("leads")
      .select("name, phone, email")
      .eq("id", sp.proprietario)
      .maybeSingle<OwnerDefaults>();
    if (data) owner = data;
  }
  return (
    <div>
      <div className="mx-auto max-w-4xl px-4 pt-4">
        <Link href="/imoveis" className="text-sm text-slate-500 hover:underline">← Imóveis</Link>
        <h1 className="text-xl font-semibold">Cadastrar imóvel</h1>
        {owner && <p className="text-sm text-slate-600">Proprietário: {owner.name}</p>}
      </div>
      <PropertyForm owner={owner} />
    </div>
  );
}
