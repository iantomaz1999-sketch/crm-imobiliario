import { createHmac, timingSafeEqual } from "node:crypto";
import { createPublicClient } from "@/lib/supabase/public";
import { fetchFormName, fetchLead, metaAppSecret, metaLeadsConfigured, metaVerifyToken, saveMetaLead } from "@/lib/meta-leads";

/**
 * Webhook dos anúncios de cadastro (Lead Ads) do Facebook e do Instagram.
 * Cadastre no app da Meta (Webhooks > Page, campo "leadgen"): https://SEU-SITE/api/leads/meta
 * A Meta avisa só o id do lead; o CRM busca as respostas com o token da página e grava no funil.
 */

// Verificação do webhook pela Meta
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const expected = metaVerifyToken();
  if (expected && q.get("hub.mode") === "subscribe" && q.get("hub.verify_token") === expected) {
    return new Response(q.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("forbidden", { status: 403 });
}

function validSignature(raw: string, header: string | null) {
  const secret = metaAppSecret();
  if (!secret || !header?.startsWith("sha256=")) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex"));
  const given = Buffer.from(header.slice(7));
  return expected.length === given.length && timingSafeEqual(expected, given);
}

type LeadgenValue = { leadgen_id?: string | number; form_id?: string | number; page_id?: string | number };

export async function POST(request: Request) {
  const raw = await request.text();
  if (!validSignature(raw, request.headers.get("x-hub-signature-256"))) {
    return new Response("assinatura inválida", { status: 401 });
  }
  let payload: { object?: string; entry?: { changes?: { field?: string; value?: LeadgenValue }[] }[] };
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("json inválido", { status: 400 });
  }
  if (!metaLeadsConfigured()) {
    console.error("meta leads: faltam META_PAGE_ID e META_ACCESS_TOKEN");
    // 500 faz a Meta tentar de novo nas próximas horas, dando tempo de corrigir a configuração.
    return new Response("não configurado", { status: 500 });
  }

  const supabase = createPublicClient();
  let failed = false;
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field !== "leadgen" || !change.value?.leadgen_id) continue;
      const v = change.value;
      const leadgenId = String(v.leadgen_id);
      const formId = v.form_id ? String(v.form_id) : undefined;
      const { lead, error } = await fetchLead(leadgenId);
      if (!lead) {
        console.error("meta leads: não deu para ler o lead", leadgenId, error);
        failed = true;
        continue;
      }
      const fid = lead.form_id ?? formId;
      const formName = fid ? await fetchFormName(fid).catch(() => null) : null;
      const { error: dbError } = await saveMetaLead(supabase, lead, {
        formId: fid,
        formName: formName ?? undefined,
        pageId: v.page_id ? String(v.page_id) : undefined,
      });
      if (dbError) {
        console.error("meta_lead_receive", dbError.message);
        failed = true;
      }
    }
  }
  // Com erro, a Meta reenvia depois; leads que já entraram não duplicam.
  return new Response(failed ? "erro" : "ok", { status: failed ? 500 : 200 });
}
