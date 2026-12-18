import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "node:crypto";
import { fmtUtc } from "@/lib/ical";

/**
 * Cliente CalDAV do iCloud (a agenda do iPhone).
 * Entra com o Apple ID e uma "senha de app" (appleid.apple.com > Entrar e Segurança > Senhas de app).
 */

const ICLOUD = "https://caldav.icloud.com/";
export const CRM_CALENDAR_NAME = "CRM Imobiliário";

export type ICloudAuth = { user: string; pass: string };
export type ICloudCalendar = { href: string; name: string };
export type ICloudItem = { href: string; ics: string };

export class ICloudError extends Error {}

// ---------- Senha guardada criptografada ----------

function key() {
  const secret = process.env.AGENDA_SECRET;
  if (!secret || secret.length < 16) return null;
  return createHash("sha256").update(secret).digest();
}

export function agendaSecretConfigured() {
  return key() !== null;
}

export function encryptSecret(plain: string) {
  const k = key();
  if (!k) throw new ICloudError("Falta a variável AGENDA_SECRET na Vercel (veja o passo a passo).");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", k, iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}

export function decryptSecret(stored: string) {
  const k = key();
  if (!k) return null;
  try {
    const [iv, tag, enc] = stored.split(".").map((s) => Buffer.from(s, "base64"));
    const d = createDecipheriv("aes-256-gcm", k, iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

// ---------- XML (respostas WebDAV) ----------

function decodeXml(v: string) {
  return v
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&amp;/g, "&");
}

/** Conteúdo da primeira tag com esse nome local (ignora o prefixo do namespace). */
function tag(xml: string, local: string) {
  const re = new RegExp(`<(?:[\\w-]+:)?${local}\\b[^>]*?(?:/>|>([\\s\\S]*?)</(?:[\\w-]+:)?${local}>)`, "i");
  const m = xml.match(re);
  return m ? (m[1] ?? "") : null;
}

function responses(xml: string) {
  const out: { href: string; body: string }[] = [];
  const re = /<(?:[\w-]+:)?response\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?response>/gi;
  for (const m of xml.matchAll(re)) {
    const href = tag(m[1], "href");
    if (href) out.push({ href: decodeXml(href.trim()), body: m[1] });
  }
  return out;
}

// ---------- HTTP ----------

async function dav(auth: ICloudAuth, url: string, method: string, body?: string, extra?: Record<string, string>) {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: basic(auth),
      "User-Agent": USER_AGENT,
      ...(body ? { "Content-Type": "application/xml; charset=utf-8" } : {}),
      ...extra,
    },
    body,
    cache: "no-store",
    redirect: "follow",
    signal: AbortSignal.timeout(15000),
  });
  if (res.status === 401) {
    throw new ICloudError(
      "O iCloud recusou o login (401). Use o e-mail principal do Apple ID (o mesmo que aparece em Ajustes > seu nome no iPhone) e uma senha de app recém-criada, sem a sua senha normal.",
    );
  }
  if (res.status === 403) {
    throw new ICloudError(`O iCloud bloqueou o acesso (403 em ${method}). Confira se o iCloud Calendário está ativado no iPhone.`);
  }
  return res;
}

const USER_AGENT = "CRM-Imobiliario/1.0 (CalDAV)";
const basic = (auth: ICloudAuth) => `Basic ${Buffer.from(`${auth.user}:${auth.pass}`, "utf8").toString("base64")}`;

const abs = (href: string, base: string) => new URL(href, base).toString();

/** Acha o endereço das agendas da conta (o "home" do CalDAV). */
export async function discoverHome(auth: ICloudAuth) {
  const r1 = await dav(
    auth,
    ICLOUD,
    "PROPFIND",
    `<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:"><d:prop><d:current-user-principal/></d:prop></d:propfind>`,
    { Depth: "0" },
  );
  const x1 = await r1.text();
  const principal = tag(tag(x1, "current-user-principal") ?? "", "href");
  if (!principal) throw new ICloudError(`O iCloud não respondeu como esperado (${r1.status}).`);
  const principalUrl = abs(decodeXml(principal.trim()), r1.url || ICLOUD);

  const r2 = await dav(
    auth,
    principalUrl,
    "PROPFIND",
    `<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><c:calendar-home-set/></d:prop></d:propfind>`,
    { Depth: "0" },
  );
  const x2 = await r2.text();
  const home = tag(tag(x2, "calendar-home-set") ?? "", "href");
  if (!home) throw new ICloudError(`Não encontrei as agendas da conta (${r2.status}).`);
  const url = abs(decodeXml(home.trim()), r2.url || principalUrl);
  return url.endsWith("/") ? url : `${url}/`;
}

/** Resumo da última resposta de listagem (para diagnosticar quando nada é encontrado). */
export let lastListDebug = "";

/** Agendas de eventos da conta (ignora listas de lembretes e caixas de convite). */
export async function listCalendars(auth: ICloudAuth, home: string): Promise<ICloudCalendar[]> {
  const r = await dav(
    auth,
    home,
    "PROPFIND",
    `<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:resourcetype/><d:displayname/><c:supported-calendar-component-set/></d:prop></d:propfind>`,
    { Depth: "1" },
  );
  if (r.status >= 400) throw new ICloudError(`Erro ao listar as agendas (${r.status}).`);
  const xml = await r.text();
  const homePath = new URL(home).pathname.replace(/\/$/, "");
  const out: ICloudCalendar[] = [];
  const found = responses(xml);
  for (const { href, body } of found) {
    const url = abs(href, r.url || home);
    if (new URL(url).pathname.replace(/\/$/, "") === homePath) continue;
    const type = tag(body, "resourcetype") ?? body;
    // Agenda = recurso "calendar" (namespace CalDAV), exceto caixas de convite e listas de lembretes
    if (!/calendar/i.test(type) || /schedule-(inbox|outbox)|notification|dropbox/i.test(type)) continue;
    const comps = tag(body, "supported-calendar-component-set");
    if (comps && /VTODO/i.test(comps) && !/VEVENT/i.test(comps)) continue;
    out.push({ href: url, name: decodeXml((tag(body, "displayname") ?? "").trim()) });
  }
  lastListDebug = `HTTP ${r.status}, ${found.length} item(ns), ${xml.length} bytes: ${xml.replace(/\s+/g, " ").slice(0, 300)}`;
  return out;
}

/** Usa a agenda "CRM Imobiliário" da conta, criando-a se ainda não existir. */
export async function ensureCrmCalendar(auth: ICloudAuth, home: string) {
  const cals = await listCalendars(auth, home);
  const found = cals.find((c) => c.name === CRM_CALENDAR_NAME);
  if (found) return found.href;
  const url = `${home}${randomUUID().toUpperCase()}/`;
  const r = await dav(
    auth,
    url,
    "MKCALENDAR",
    `<?xml version="1.0" encoding="utf-8"?><c:mkcalendar xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:a="http://apple.com/ns/ical/"><d:set><d:prop><d:displayname>${CRM_CALENDAR_NAME}</d:displayname><a:calendar-color>#1D4ED8FF</a:calendar-color><c:supported-calendar-component-set><c:comp name="VEVENT"/></c:supported-calendar-component-set></d:prop></d:set></c:mkcalendar>`,
  );
  if (r.status === 201 || r.status === 200) return url;
  // Sem permissão para criar: usa a primeira agenda da conta
  if (cals[0]) return cals[0].href;
  throw new ICloudError(`Não consegui criar a agenda ${CRM_CALENDAR_NAME} (${r.status}).`);
}

export async function putEvent(auth: ICloudAuth, href: string, ics: string) {
  const r = await fetch(href, {
    method: "PUT",
    headers: {
      Authorization: basic(auth),
      "User-Agent": USER_AGENT,
      "Content-Type": "text/calendar; charset=utf-8",
    },
    body: ics,
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (r.status >= 400) throw new ICloudError(`O iCloud não aceitou o evento (${r.status}).`);
}

export async function deleteEvent(auth: ICloudAuth, href: string) {
  const r = await dav(auth, href, "DELETE");
  if (r.status >= 400 && r.status !== 404 && r.status !== 410) {
    throw new ICloudError(`O iCloud não apagou o evento (${r.status}).`);
  }
}

/** Busca um evento pelo endereço. null = não existe mais (foi apagado no iPhone). */
export async function getEvent(auth: ICloudAuth, href: string) {
  const r = await dav(auth, href, "GET");
  if (r.status === 404 || r.status === 410) return null;
  if (r.status >= 400) throw new ICloudError(`Erro ao ler evento (${r.status}).`);
  return r.text();
}

/** Eventos de uma agenda entre duas datas (repetições já expandidas). */
export async function eventsInRange(auth: ICloudAuth, calendar: string, from: Date, to: Date): Promise<ICloudItem[]> {
  const s = fmtUtc(from);
  const e = fmtUtc(to);
  const r = await dav(
    auth,
    calendar,
    "REPORT",
    `<?xml version="1.0" encoding="utf-8"?><c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:getetag/><c:calendar-data><c:expand start="${s}" end="${e}"/></c:calendar-data></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:time-range start="${s}" end="${e}"/></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>`,
    { Depth: "1" },
  );
  if (r.status >= 400) throw new ICloudError(`Erro ao ler a agenda (${r.status}).`);
  const xml = await r.text();
  const out: ICloudItem[] = [];
  for (const { href, body } of responses(xml)) {
    const data = tag(body, "calendar-data");
    if (data) out.push({ href: abs(href, r.url || calendar), ics: decodeXml(data) });
  }
  return out;
}
