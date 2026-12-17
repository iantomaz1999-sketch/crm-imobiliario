import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { deleteProperty } from "@/app/actions/properties";
import { createDeal } from "@/app/actions/crm";
import { createAppraisal } from "@/app/actions/appraisals";
import { APPRAISAL_STATUS_LABELS, type Appraisal } from "@/lib/ptam/model";
import type { Lead, Property, PropertyConfirmation } from "@/lib/types";
import { portalIssues } from "@/lib/portals";
import { matchReasons, hasSearch } from "@/lib/match";
import { brl } from "@/lib/format";
import WhatsAppSend from "@/components/whatsapp-send";
import ConfirmBox from "./confirm-box";
import type { OwnerSummary } from "@/app/actions/owners";
import PropertyForm from "../property-form";
import ShareBox from "./share-box";

function nowMs() {
  return Date.now();
}

export default async function EditPropertyPage({ params, searchParams }: PageProps<"/imoveis/[id]">) {
  const { id } = await params;
  const { salvo } = await searchParams;
  const { supabase } = await requireUser();
  const [{ data: property }, { data: leads }, { data: history }, { data: appraisals }] = await Promise.all([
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
    supabase
      .from("appraisals")
      .select("id, number, status, purpose, final_value, issued_at")
      .eq("property_id", id)
      .order("created_at", { ascending: false })
      .returns<Pick<Appraisal, "id" | "number" | "status" | "purpose" | "final_value" | "issued_at">[]>(),
  ]);
  if (history?.some((h) => !h.seen)) {
    await supabase.from("property_confirmations").update({ seen: true }).eq("property_id", id).eq("seen", false);
  }
  if (!property) notFound();

  const { data: owner } = property.owner_id
    ? await supabase
        .from("owners")
        .select("id, name, phone, email, document")
        .eq("id", property.owner_id)
        .maybeSingle<OwnerSummary>()
    : { data: null };
  // Imóvel antigo, com o proprietário só digitado: já abre o cadastro com esses dados
  const ownerDraft = !owner && (property.owner_name || property.owner_phone)
    ? { name: property.owner_name, phone: property.owner_phone, email: property.owner_email }
    : null;

  const { data: openStages } = await supabase.from("stages").select("id").eq("kind", "open");
  const { data: openLeads } = await supabase
    .from("leads")
    .select("*")
    .in("stage_id", (openStages ?? []).map((s) => s.id))
    .limit(2000)
    .returns<Lead[]>();
  const matches = (openLeads ?? [])
    .filter((l) => hasSearch(l) && l.property_id !== property.id)
    .map((l) => ({ l, reasons: matchReasons(property, l) }))
    .filter((m) => m.reasons);
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");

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
          <Link href={`/imoveis/${property.id}/avaliacao`} className="btn-ghost">
            Estudo rápido de valor
          </Link>
          <form action={createAppraisal}>
            <input type="hidden" name="property_id" value={property.id} />
            <button className="btn-ghost">Nova avaliação (PTAM)</button>
          </form>
          {property.purpose !== "locacao" && (
            <Link href={`/calculadora?imovel=${property.id}`} className="btn-ghost">
              Simular financiamento
            </Link>
          )}
        </div>
        {appraisals && appraisals.length > 0 && (
          <div className="rounded-xl bg-white p-3 text-sm ring-1 ring-slate-200">
            <span className="font-medium">Avaliações:</span>{" "}
            {appraisals.map((a, i) => (
              <span key={a.id}>
                {i > 0 && " · "}
                <Link href={`/avaliacoes/${a.id}`} className="underline">
                  {a.number}
                </Link>{" "}
                <span className="text-slate-500">
                  {APPRAISAL_STATUS_LABELS[a.status]}
                  {a.final_value != null && ` · ${brl(Number(a.final_value))}${a.purpose === "locacao" ? "/mês" : ""}`}
                </span>
              </span>
            ))}
          </div>
        )}
        <form action={createDeal} className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 text-sm ring-1 ring-slate-200">
          <span className="font-medium">Proposta e contrato em PDF:</span>
          <input type="hidden" name="property_id" value={property.id} />
          {property.purpose === "venda_locacao" ? (
            <select className="input w-auto" name="kind" defaultValue="venda">
              <option value="venda">Venda</option>
              <option value="locacao">Locação</option>
            </select>
          ) : (
            <input type="hidden" name="kind" value={property.purpose === "locacao" ? "locacao" : "venda"} />
          )}
          <select className="input w-auto min-w-40 flex-1" name="lead_id" defaultValue={leads?.[0]?.id ?? ""}>
            <option value="">Cliente (opcional)...</option>
            {[...(leads ?? []), ...matches.map((m) => m.l).filter((l) => !leads?.some((x) => x.id === l.id))].map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
          <button className="btn-ghost">Gerar</button>
        </form>
        {property.status === "ativo" && (
          <div className="rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
            <h2 className="mb-1 font-semibold">Leads que procuram um imóvel assim ({matches.length})</h2>
            {matches.length === 0 ? (
              <p className="text-slate-500">
                Nenhum lead em aberto com busca compatível. Preencha &quot;O que procura&quot; nos leads para o CRM cruzar.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {matches.slice(0, 30).map(({ l, reasons }) => {
                  const forRent = (l.want_purpose ?? (property.purpose === "locacao" ? "locacao" : "venda")) === "locacao";
                  const price = forRent ? property.rent_price : property.sale_price;
                  const msg = `Oi, ${l.name.split(" ")[0]}! Acabou de entrar um imóvel que combina com o que você procura: ${property.title}${price ? `, ${brl(price)}${forRent ? "/mês" : ""}` : ""}. Veja as fotos: ${site}/imovel/${property.slug}`;
                  return (
                    <li key={l.id} className="flex items-center gap-2 py-2">
                      <Link href={`/leads/${l.id}`} className="min-w-0 flex-1 truncate hover:underline">
                        {l.name}
                        <span className="block text-xs text-slate-500">combina em {reasons!.join(", ") || "finalidade"}</span>
                      </Link>
                      <WhatsAppSend phone={l.phone} text={msg} leadId={l.id} label="Enviar" />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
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
      <PropertyForm property={property} owner={owner} ownerDraft={ownerDraft} />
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
