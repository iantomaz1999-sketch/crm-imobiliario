import { timingSafeEqual } from "node:crypto";
import { createPublicClient, withRpcKey } from "@/lib/supabase/public";

/**
 * Recebe os leads do Grupo OLX (ZAP Imóveis, Viva Real e OLX) e coloca no funil.
 * URL para cadastrar no Canal Pro: https://SEU-SITE/api/leads/grupo-olx?token=SEU_TOKEN
 * O token fica na variável LEADS_WEBHOOK_TOKEN da Vercel.
 */

function validToken(given: string | null) {
  const expected = process.env.LEADS_WEBHOOK_TOKEN ?? "";
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");

export async function POST(request: Request) {
  if (!validToken(new URL(request.url).searchParams.get("token"))) {
    return Response.json({ error: "token inválido" }, { status: 401 });
  }
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }

  const phone = [str(body.ddd), str(body.phone)].join("") || str(body.phoneNumber);
  const name = str(body.name) || "Lead do portal";
  const email = str(body.email);
  if (!phone && !email) return Response.json({ error: "lead sem telefone e e-mail" }, { status: 422 });

  const transaction = str(body.transactionType).toUpperCase();
  const extra = (body.extraData ?? {}) as Record<string, unknown>;
  const leadType = str(extra.leadType);
  const temperature = str(body.temperature);
  const message = [
    str(body.message),
    temperature && `Temperatura no portal: ${temperature}`,
    leadType && `Canal: ${leadType}`,
    str(body.originListingId) && `Anúncio no portal: ${str(body.originListingId)}`,
  ]
    .filter(Boolean)
    .join("\n");

  const { data, error } = await createPublicClient().rpc("capture_lead", withRpcKey({
    p_name: name.slice(0, 120),
    p_phone: phone.slice(0, 30) || null,
    p_email: email.slice(0, 200) || null,
    p_message: message.slice(0, 4000) || null,
    p_source: "Portal (ZAP/VivaReal/OLX)",
    p_property_code: str(body.clientListingId) || null,
    p_transaction: transaction === "RENT" ? "locacao" : transaction === "SELL" ? "venda" : null,
    p_external_id: str(body.originLeadId) ? `grupo-olx:${str(body.originLeadId)}` : null,
  }));
  if (error) {
    console.error("capture_lead", error.message);
    return Response.json({ error: "falha ao salvar" }, { status: 500 });
  }
  return Response.json({ ok: true, lead: data });
}
