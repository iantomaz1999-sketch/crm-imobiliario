import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import PrintButton from "@/components/print-button";
import Logo from "@/components/logo";
import { brand } from "@/lib/brand";
import { brl } from "@/lib/format";
import { PROPERTY_TYPE_LABELS, type Deal, type Property } from "@/lib/types";

const blank = (v?: string | null, size = 30) => (v && v.trim() ? v : "_".repeat(size));

function moneyText(v?: string | number | null) {
  if (v == null || v === "") return blank(null, 18);
  const n = typeof v === "number" ? v : Number(String(v).replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? brl(n) : String(v);
}

function today() {
  return new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
}

export default async function DealDocumentPage({ params, searchParams }: PageProps<"/negocios/[id]/documento">) {
  const { id } = await params;
  const { tipo } = await searchParams;
  const { supabase } = await requireUser();
  const { data: deal } = await supabase.from("deals").select("*").eq("id", id).maybeSingle<Deal>();
  if (!deal) notFound();
  const { data: p } = deal.property_id
    ? await supabase.from("properties").select("*").eq("id", deal.property_id).maybeSingle<Property>()
    : { data: null };
  const c = deal.contract;
  const contract = tipo === "contrato" && deal.kind === "locacao";
  const address = p
    ? [p.street && `${p.street}${p.number ? `, ${p.number}` : ""}`, p.complement, p.neighborhood, p.city && `${p.city}/${p.state ?? ""}`, p.zip && `CEP ${p.zip}`]
        .filter(Boolean)
        .join(", ")
    : null;
  const propertyLine = p
    ? `${PROPERTY_TYPE_LABELS[p.type] ?? p.type} situado(a) em ${address || blank(null, 50)}${p.registry_number ? `, matrícula nº ${p.registry_number}${p.registry_office ? ` do ${p.registry_office}` : ""}` : ""}`
    : blank(null, 70);

  return (
    <div className="space-y-3 py-4 print:py-0">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-3 px-4 print:hidden">
        <Link href={`/negocios/${id}`} className="text-sm text-slate-500 hover:underline">← Voltar ao negócio</Link>
        <p className="text-xs text-slate-500">Campos em branco aparecem com linha para preencher à mão.</p>
        <div className="ml-auto">
          <PrintButton />
        </div>
      </div>
      <article className="mx-auto max-w-3xl space-y-4 bg-white p-8 text-[13px] leading-relaxed text-slate-900 print:max-w-none print:p-0">
        <header className="flex items-center gap-4 border-b border-slate-300 pb-3">
          <Logo layout="full" className="h-14 w-auto" />
          <div className="ml-auto text-right text-xs text-slate-600">
            {brand.shortName} · {brand.tagline}
            <br />
            {brand.creci}
          </div>
        </header>

        {contract ? (
          <>
            <h1 className="text-center text-base font-bold uppercase">Contrato de locação {c.finalidade?.toLowerCase().startsWith("com") ? "não residencial" : "residencial"}</h1>
            <p>
              <strong>LOCADOR(A):</strong> {blank(c.locador_nome ?? p?.owner_name)}, CPF {blank(c.locador_cpf, 14)}, residente em {blank(c.locador_endereco, 40)}.
            </p>
            <p>
              <strong>LOCATÁRIO(A):</strong> {blank(c.inquilino_nome)}, {blank(c.inquilino_estado_civil, 12)}, {blank(c.inquilino_profissao, 15)}, RG {blank(c.inquilino_rg, 12)}, CPF {blank(c.inquilino_cpf, 14)}, residente em {blank(c.inquilino_endereco, 40)}.
            </p>
            <p>As partes acima celebram o presente contrato de locação, regido pela Lei nº 8.245/91, mediante as cláusulas a seguir.</p>
            <ol className="list-decimal space-y-2 pl-5">
              <li><strong>Objeto.</strong> O imóvel {propertyLine}, destinado exclusivamente a uso {blank(c.finalidade ?? "residencial", 12)}.</li>
              <li><strong>Prazo.</strong> {blank(c.prazo_meses ?? "30", 3)} meses, com início em {blank(c.inicio, 10)}. Findo o prazo, a locação poderá prorrogar-se nos termos da lei.</li>
              <li><strong>Aluguel.</strong> {moneyText(deal.value)} mensais, com vencimento todo dia {blank(c.vencimento, 2)}, pagos por {blank(c.pagamento, 25)}. Em caso de atraso, incidirão multa de 10%, juros de 1% ao mês e correção monetária.</li>
              <li><strong>Reajuste.</strong> Anual, pela variação acumulada do {blank(c.reajuste ?? "IGP-M", 6)} ou, na sua falta, de outro índice oficial que o substitua.</li>
              <li><strong>Encargos.</strong> Cabem ao LOCATÁRIO o IPTU{p?.iptu ? ` (atualmente ${brl(p.iptu)}/ano)` : ""}, as despesas ordinárias de condomínio{p?.condo_fee ? ` (atualmente ${brl(p.condo_fee)}/mês)` : ""} e o consumo de água, luz e gás, que deverão ser transferidos para seu nome quando possível.</li>
              <li><strong>Garantia.</strong> {blank(c.garantia, 30)}{c.fiador ? `: ${c.fiador}` : ""}, nos termos do art. 37 da Lei nº 8.245/91.</li>
              <li><strong>Conservação e vistoria.</strong> O LOCATÁRIO recebe o imóvel conforme o laudo de vistoria de entrada, que integra este contrato, e se obriga a devolvê-lo no mesmo estado, ressalvado o desgaste natural do uso.</li>
              <li><strong>Benfeitorias.</strong> Nenhuma alteração ou benfeitoria poderá ser feita sem autorização por escrito do LOCADOR. As benfeitorias úteis ou voluptuárias não serão indenizadas.</li>
              <li><strong>Cessão e sublocação.</strong> É vedado ao LOCATÁRIO ceder, sublocar ou emprestar o imóvel, no todo ou em parte, sem consentimento por escrito do LOCADOR.</li>
              <li><strong>Rescisão.</strong> A devolução antecipada do imóvel obriga o LOCATÁRIO ao pagamento de multa equivalente a {blank(c.multa_meses ?? "3", 2)} aluguéis, proporcional ao tempo restante do contrato (art. 4º da Lei nº 8.245/91).</li>
              <li><strong>Vistoria periódica.</strong> O LOCADOR poderá vistoriar o imóvel mediante combinação prévia de dia e hora.</li>
              <li><strong>Foro.</strong> Fica eleito o foro da comarca de {blank(p?.city ?? "São José do Rio Preto", 20)}/{blank(p?.state ?? "SP", 2)} para dirimir questões deste contrato.</li>
            </ol>
            <p>E, por estarem de acordo, assinam o presente em duas vias, na presença de duas testemunhas.</p>
            <p className="text-right">{blank(p?.city ?? "São José do Rio Preto", 20)}, {today()}.</p>
            <Signatures names={["LOCADOR(A)", "LOCATÁRIO(A)", ...(c.fiador ? ["FIADOR(A)"] : []), "Testemunha 1", "Testemunha 2"]} />
            <p className="border-t border-slate-200 pt-2 text-[11px] text-slate-500 print:hidden">
              Modelo de referência. Revise as cláusulas com um advogado antes de assinar.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-center text-base font-bold uppercase">
              Proposta de {deal.kind === "locacao" ? "locação" : "compra"} de imóvel
            </h1>
            <p><strong>Imóvel:</strong> {p ? `${p.code} · ` : ""}{propertyLine}.</p>
            {deal.kind === "venda" ? (
              <>
                <p>
                  <strong>Proponente comprador(a):</strong> {blank(c.comprador_nome)}, CPF {blank(c.comprador_cpf, 14)}, {blank(c.comprador_estado_civil, 12)}, residente em {blank(c.comprador_endereco, 40)}.
                </p>
                <p><strong>Proprietário(a) vendedor(a):</strong> {blank(c.vendedor_nome ?? p?.owner_name)}, CPF {blank(c.vendedor_cpf, 14)}.</p>
                <p>
                  <strong>Valor anunciado:</strong> {p?.sale_price ? brl(p.sale_price) : blank(null, 15)} · <strong>Valor oferecido:</strong> {moneyText(c.valor_oferta ?? deal.value)}
                </p>
                <p><strong>Sinal:</strong> {moneyText(c.sinal)}</p>
                <p><strong>Forma de pagamento:</strong> {blank(c.forma_pagamento, 60)}</p>
                <p><strong>Prazo para escritura:</strong> {blank(c.prazo_escritura, 20)}</p>
              </>
            ) : (
              <>
                <p>
                  <strong>Proponente locatário(a):</strong> {blank(c.inquilino_nome)}, CPF {blank(c.inquilino_cpf, 14)}, {blank(c.inquilino_profissao, 15)}, residente em {blank(c.inquilino_endereco, 40)}.
                </p>
                <p><strong>Aluguel proposto:</strong> {moneyText(deal.value)} por mês · <strong>Prazo:</strong> {blank(c.prazo_meses ?? "30", 3)} meses</p>
                <p><strong>Garantia oferecida:</strong> {blank(c.garantia, 30)}</p>
                <p><strong>Início pretendido:</strong> {blank(c.inicio, 10)}</p>
              </>
            )}
            <p><strong>Validade desta proposta:</strong> {blank(c.validade ?? "5 dias", 12)}</p>
            <p>
              O(a) proponente declara ter visitado o imóvel e estar ciente de suas condições. Esta proposta é intermediada por {brand.shortName}, {brand.creci}, e só gera
              obrigações após aceite do proprietário e assinatura do contrato definitivo.
            </p>
            <p className="text-right">{blank(p?.city ?? "São José do Rio Preto", 20)}, {today()}.</p>
            <Signatures names={["Proponente", "Proprietário(a) (de acordo)", `${brand.shortName} · ${brand.creci}`]} />
          </>
        )}
      </article>
    </div>
  );
}

function Signatures({ names }: { names: string[] }) {
  return (
    <div className="grid break-inside-avoid grid-cols-2 gap-x-10 gap-y-12 pt-10 text-center text-xs">
      {names.map((n) => (
        <div key={n} className="border-t border-slate-500 pt-1">{n}</div>
      ))}
    </div>
  );
}
