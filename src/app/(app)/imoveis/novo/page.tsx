import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import type { OwnerSummary } from "@/app/actions/owners";
import PropertyForm from "../property-form";
import type { OwnerDraft } from "../owner-picker";

export default async function NewPropertyPage({ searchParams }: PageProps<"/imoveis/novo">) {
  const sp = await searchParams;
  let owner: OwnerSummary | null = null;
  let ownerDraft: OwnerDraft | null = null;
  if (typeof sp.proprietario === "string") {
    // Vindo da captação: vincula ao proprietário desse lead, ou já abre o cadastro dele preenchido.
    const { supabase } = await requireUser();
    const [{ data: existing }, { data: lead }] = await Promise.all([
      supabase
        .from("owners")
        .select("id, name, phone, email, document")
        .eq("lead_id", sp.proprietario)
        .maybeSingle<OwnerSummary>(),
      supabase
        .from("leads")
        .select("id, name, phone, email")
        .eq("id", sp.proprietario)
        .maybeSingle<{ id: string; name: string; phone: string | null; email: string | null }>(),
    ]);
    if (existing) owner = existing;
    else if (lead) ownerDraft = { name: lead.name, phone: lead.phone, email: lead.email, lead_id: lead.id };
  }
  const ownerName = owner?.name ?? ownerDraft?.name;
  return (
    <div>
      <div className="mx-auto max-w-4xl px-4 pt-4">
        <Link href="/imoveis" className="text-sm text-slate-500 hover:underline">← Imóveis</Link>
        <h1 className="text-xl font-semibold">Cadastrar imóvel</h1>
        {ownerName && <p className="text-sm text-slate-600">Proprietário: {ownerName}</p>}
      </div>
      <PropertyForm owner={owner} ownerDraft={ownerDraft} />
    </div>
  );
}
