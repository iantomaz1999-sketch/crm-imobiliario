import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { deleteProperty } from "@/app/actions/properties";
import type { Lead, Property, PropertyConfirmation } from "@/lib/types";
import { portalIssues } from "@/lib/portals";
import ConfirmBox from "./confirm-box";
import PropertyForm from "../property-form";
import ShareBox from "./share-box";

function nowMs() {
  return Date.now();
}

export default async function EditPropertyPage({ params, searchParams }: PageProps<"/imoveis/[id]">) {
  const { id } = await params;
  const { salvo } = await searchParams;
  const { supabase } = await requireUser();
  const [{ data: property }, { data: leads }, { data: history }] = await Promise.all([
    supabase.from("properties").select("*").eq("id", id).maybeSingle<Property>(),
    supabase
      .from("leads")
      .select("id, name, phone")
      .eq("property_id", id)
      .returns<Pick<Lead, "id" | "name" | "phone">[]>(),
    supabase
      .from("property_confirmations")
      .select("*")
      .eq("property_id", id)
      .order("created_at", { ascending: false })
      .limit(5)
      .returns<PropertyConfirmation[]>(),
  ]);
  if (history?.some((h) => !h.seen)) {
    await supabase.from("property_confirmations").update({ seen: true }).eq("property_id", id).eq("seen", false);
  }
  if (!property) notFound();

  return (
    <div>
      <div className="mx-auto max-w-4xl space-y-3 px-4 pt-4">
        <Link href="/imoveis" className="text-sm text-slate-500 hover:underline">← Imóveis</Link>
        <h1 className="text-xl font-semibold">
          {property.title} <span className="text-sm font-normal text-slate-500">{property.code}</span>
        </h1>
        {salvo && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Imóvel salvo.</p>}
        <ShareBox property={property} />
        <ConfirmBox
          property={property}
          history={history ?? []}
          siteUrl={process.env.NEXT_PUBLIC_SITE_URL ?? ""}
          now={nowMs()}
        />
        <PortalStatus property={property} />
        <div className="flex flex-wrap gap-2">
          <Link href={`/imoveis/${property.id}/marketplace`} className="btn-ghost">
            Publicar no Marketplace
          </Link>
          <Link href={`/imoveis/${property.id}/ficha`} className="btn-ghost">
            Ficha para imprimir
          </Link>
        </div>
        {leads && leads.length > 0 && (
          <div className="rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
            <h2 className="mb-2 font-semibold">Leads interessados ({leads.length})</h2>
            <ul className="flex flex-wrap gap-2">
              {leads.map((l) => (
                <li key={l.id}>
                  <Link href={`/leads/${l.id}`} className="rounded-md bg-slate-100 px-2 py-1 hover:bg-slate-200">
                    {l.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <PropertyForm property={property} />
      <form action={deleteProperty} className="mx-auto max-w-4xl px-4 pb-8">
        <input type="hidden" name="id" value={property.id} />
        <button className="text-sm text-red-600 hover:underline">Excluir imóvel e fotos</button>
      </form>
    </div>
  );
}

function PortalStatus({ property }: { property: Property }) {
  const issues = portalIssues(property);
  let message: React.ReactNode;
  let tone = "bg-amber-50 text-amber-900 ring-amber-200";
  if (!property.publish_portals) {
    message = "Não vai para ZAP, Viva Real e OLX (opção desmarcada em Divulgação).";
    tone = "bg-slate-50 text-slate-700 ring-slate-200";
  } else if (issues.length) {
    message = (
      <>
        Para ir para ZAP, Viva Real e OLX, falta: <strong>{issues.join(", ")}</strong>.
      </>
    );
  } else if (property.status !== "ativo") {
    message = "Ficha completa para os portais. Ele entra no envio quando a situação for Ativo.";
    tone = "bg-slate-50 text-slate-700 ring-slate-200";
  } else {
    message = "Ficha completa: está no envio para ZAP, Viva Real e OLX.";
    tone = "bg-green-50 text-green-800 ring-green-200";
  }
  return <p className={`rounded-lg px-3 py-2 text-sm ring-1 ${tone}`}>{message}</p>;
}
