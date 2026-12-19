/**
 * Meta Lead Ads (formulários de cadastro nos anúncios do Facebook e do Instagram).
 * Configuração pelas variáveis da Vercel. Use só no servidor.
 *
 * META_PAGE_ID       ID da página do Facebook que roda os anúncios
 * META_ACCESS_TOKEN  token sem validade de um usuário do sistema (ou token da página) com
 *                    leads_retrieval, pages_manage_metadata, pages_show_list,
 *                    pages_read_engagement, pages_manage_ads e ads_management
 * META_APP_SECRET    chave secreta do app (se for o mesmo app do WhatsApp, pode ficar vazio)
 * META_VERIFY_TOKEN  texto qualquer, igual ao cadastrado no webhook (idem)
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { withRpcKey } from "@/lib/supabase/public";

const GRAPH = "https://graph.facebook.com/v26.0";

export function metaLeadsConfigured() {
  return !!(process.env.META_PAGE_ID && process.env.META_ACCESS_TOKEN);
}

export function metaAppSecret() {
  return process.env.META_APP_SECRET || process.env.WHATSAPP_APP_SECRET || "";
}

export function metaVerifyToken() {
  return process.env.META_VERIFY_TOKEN || process.env.WHATSAPP_VERIFY_TOKEN || "";
}

type GraphError = { error?: { message?: string; code?: number } };

async function graph<T>(path: string, token: string, init?: RequestInit): Promise<T & GraphError> {
  const sep = path.includes("?") ? "&" : "?";
  const res = await fetch(`${GRAPH}/${path}${sep}access_token=${encodeURIComponent(token)}`, {
    ...init,
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as T & GraphError;
  if (!res.ok && !data.error) data.error = { message: `erro ${res.status}` };
  return data;
}

let cachedPageToken: { token: string; at: number } | null = null;

/**
 * Token da página. Com token de usuário do sistema, a Meta devolve o token da página;
 * se o que está na variável já é um token de página, usa ele mesmo.
 */
async function pageToken() {
  const base = process.env.META_ACCESS_TOKEN ?? "";
  const pageId = process.env.META_PAGE_ID ?? "";
  if (cachedPageToken && Date.now() - cachedPageToken.at < 30 * 60 * 1000) return cachedPageToken.token;
  const data = await graph<{ access_token?: string }>(`${pageId}?fields=access_token`, base);
  const token = data.access_token ?? base;
  cachedPageToken = { token, at: Date.now() };
  return token;
}

export type MetaLead = {
  id: string;
  created_time?: string;
  form_id?: string;
  ad_name?: string;
  campaign_name?: string;
  platform?: string;
  field_data?: { name: string; values?: string[] }[];
};

const BASIC_FIELDS = "id,created_time,form_id,field_data";
const FULL_FIELDS = `${BASIC_FIELDS},ad_name,campaign_name,platform`;

/** Busca as respostas de um lead. Tenta com campanha/anúncio/plataforma e, se a Meta recusar, só o básico. */
export async function fetchLead(leadgenId: string): Promise<{ lead?: MetaLead; error?: string }> {
  const token = await pageToken();
  let data = await graph<MetaLead>(`${encodeURIComponent(leadgenId)}?fields=${FULL_FIELDS}`, token);
  if (data.error) data = await graph<MetaLead>(`${encodeURIComponent(leadgenId)}?fields=${BASIC_FIELDS}`, token);
  if (data.error || !data.id) return { error: data.error?.message ?? "lead não encontrado" };
  return { lead: data };
}

/** Nome do formulário (para aparecer no CRM). */
export async function fetchFormName(formId: string) {
  const token = await pageToken();
  const data = await graph<{ name?: string }>(`${encodeURIComponent(formId)}?fields=name`, token);
  return data.name ?? null;
}

export type MetaForm = { id: string; name?: string; status?: string; leads_count?: number };

/** Formulários de cadastro da página. */
export async function fetchForms(): Promise<{ forms?: MetaForm[]; error?: string }> {
  const token = await pageToken();
  const data = await graph<{ data?: MetaForm[] }>(
    `${process.env.META_PAGE_ID}/leadgen_forms?fields=id,name,status,leads_count&limit=100`,
    token,
  );
  if (data.error) return { error: data.error.message };
  return { forms: data.data ?? [] };
}

/** Leads de um formulário criados depois de `since` (a Meta guarda os últimos 90 dias). */
export async function fetchFormLeads(formId: string, since: Date): Promise<{ leads?: MetaLead[]; error?: string }> {
  const token = await pageToken();
  const filtering = encodeURIComponent(
    JSON.stringify([{ field: "time_created", operator: "GREATER_THAN", value: Math.floor(since.getTime() / 1000) }]),
  );
  const leads: MetaLead[] = [];
  let path = `${encodeURIComponent(formId)}/leads?fields=${BASIC_FIELDS}&limit=100&filtering=${filtering}`;
  for (let page = 0; page < 20; page++) {
    const data = await graph<{ data?: MetaLead[]; paging?: { cursors?: { after?: string }; next?: string } }>(path, token);
    if (data.error) return leads.length ? { leads } : { error: data.error.message };
    leads.push(...(data.data ?? []));
    const after = data.paging?.next ? data.paging.cursors?.after : undefined;
    if (!after) break;
    path = `${encodeURIComponent(formId)}/leads?fields=${BASIC_FIELDS}&limit=100&filtering=${filtering}&after=${encodeURIComponent(after)}`;
  }
  return { leads };
}

/** Liga a página ao app para a Meta avisar o CRM a cada lead novo. */
export async function subscribePage(): Promise<{ ok?: true; error?: string }> {
  const token = await pageToken();
  const data = await graph<{ success?: boolean | string }>(
    `${process.env.META_PAGE_ID}/subscribed_apps?subscribed_fields=leadgen`,
    token,
    { method: "POST" },
  );
  if (data.error || !data.success) return { error: data.error?.message ?? "a Meta não confirmou" };
  return { ok: true };
}

/** Confere se a página já está ligada ao app com o campo leadgen. */
export async function pageSubscribed(): Promise<boolean | null> {
  const token = await pageToken();
  const data = await graph<{ data?: { subscribed_fields?: string[] }[] }>(
    `${process.env.META_PAGE_ID}/subscribed_apps`,
    token,
  );
  if (data.error) return null;
  return (data.data ?? []).some((a) => a.subscribed_fields?.includes("leadgen"));
}

// ---- Leitura das respostas ----

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Nomes amigáveis das perguntas padrão da Meta. */
const LABELS: Record<string, string> = {
  full_name: "Nome",
  first_name: "Nome",
  last_name: "Sobrenome",
  email: "E-mail",
  phone_number: "Telefone",
  city: "Cidade",
  state: "Estado",
  zip_code: "CEP",
  post_code: "CEP",
  street_address: "Endereço",
  job_title: "Cargo",
  company_name: "Empresa",
  date_of_birth: "Nascimento",
  whatsapp_number: "WhatsApp",
};

function label(key: string) {
  return LABELS[key] ?? key.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

/** Separa nome, telefone, e-mail e código do imóvel, e monta o texto com todas as respostas. */
export function parseLead(lead: MetaLead) {
  const fields = new Map<string, string>();
  for (const f of lead.field_data ?? []) {
    const v = (f.values ?? []).filter(Boolean).join(", ").trim();
    if (v) fields.set(f.name, v);
  }
  const get = (...keys: string[]) => keys.map((k) => fields.get(k)).find(Boolean) ?? "";
  const name =
    get("full_name", "nome_completo", "nome") || [get("first_name"), get("last_name")].filter(Boolean).join(" ");
  const phone = get("phone_number", "whatsapp_number", "telefone", "whatsapp", "celular");
  const email = get("email", "e-mail");
  // Pergunta personalizada com o código do imóvel (ex.: "codigo_do_imovel") ou o código no nome do anúncio
  let code = "";
  for (const [k, v] of fields) {
    const n = norm(k);
    if (n.includes("codigo") || n.includes("referencia") || n === "imovel" || n === "ref") {
      code = v;
      break;
    }
  }
  if (!code && lead.ad_name) {
    const m = lead.ad_name.match(/\[([A-Za-z0-9-]{2,20})\]/);
    if (m) code = m[1];
  }
  // Respostas de múltipla escolha vêm como "ate_500_mil"
  const answers = [...fields].map(([k, v]) => `${label(k)}: ${v.replace(/_/g, " ")}`).join("\n");
  return { name, phone, email, code, answers };
}

/** A Meta manda datas como 2026-12-17T01:40:12+0000. */
function toIso(t?: string) {
  if (!t) return null;
  const d = new Date(t.replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Grava um lead da Meta no CRM (funil do formulário, origem marcada, sem duplicar). */
export async function saveMetaLead(
  supabase: SupabaseClient,
  lead: MetaLead,
  extra: { formId?: string; formName?: string; pageId?: string } = {},
) {
  const p = parseLead(lead);
  return supabase.rpc("meta_lead_receive", withRpcKey({
    p_leadgen_id: lead.id,
    p_form_id: lead.form_id ?? extra.formId ?? "",
    p_form_name: extra.formName ?? null,
    p_page_id: extra.pageId ?? process.env.META_PAGE_ID ?? null,
    p_platform: lead.platform ?? null,
    p_name: p.name.slice(0, 120) || null,
    p_phone: p.phone.slice(0, 30) || null,
    p_email: p.email.slice(0, 200) || null,
    p_property_code: p.code.slice(0, 30) || null,
    p_answers: p.answers.slice(0, 7000) || null,
    p_campaign: lead.campaign_name ?? null,
    p_ad: lead.ad_name ?? null,
    p_created_at: toIso(lead.created_time),
  }));
}
