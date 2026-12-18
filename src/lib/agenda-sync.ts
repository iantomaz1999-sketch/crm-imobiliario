import type { SupabaseClient } from "@supabase/supabase-js";
import { calendarIcs, parseIcs, type IcsEventInput, type ParsedEvent } from "@/lib/ical";
import {
  decryptSecret,
  deleteEvent,
  eventsInRange,
  getEvent,
  lastListDebug,
  listCalendars,
  putEvent,
  type ICloudAuth,
} from "@/lib/icloud";

/**
 * Sincronização do CRM com a agenda do iPhone (iCloud):
 * - CRM → iPhone: cada visita, tarefa com data e compromisso vira um evento na agenda "CRM Imobiliário".
 * - iPhone → CRM: ao abrir a Agenda do CRM, lê o iCloud. Visitas/tarefas remarcadas ou apagadas no iPhone
 *   são atualizadas no CRM, e os outros compromissos do iPhone aparecem em "Compromissos".
 */

export type AgendaSyncRow = {
  user_id: string;
  feed_token: string;
  icloud_user: string | null;
  icloud_password_enc: string | null;
  icloud_home: string | null;
  icloud_calendar: string | null;
  last_pull_at: string | null;
  last_error: string | null;
};

type Conn = { userId: string; auth: ICloudAuth; home: string; calendar: string };

const UID_DOMAIN = "@crm-imobiliario";
const DAY = 86400000;
const PULL_EVERY_MS = 2 * 60 * 1000;

function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
}

export async function getAgendaRow(supabase: SupabaseClient) {
  const { data } = await supabase.from("agenda_sync").select("*").maybeSingle<AgendaSyncRow>();
  return data;
}

async function getConnection(supabase: SupabaseClient): Promise<Conn | null> {
  const row = await getAgendaRow(supabase);
  if (!row?.icloud_user || !row.icloud_password_enc || !row.icloud_home || !row.icloud_calendar) return null;
  const pass = decryptSecret(row.icloud_password_enc);
  if (!pass) return null;
  return { userId: row.user_id, auth: { user: row.icloud_user, pass }, home: row.icloud_home, calendar: row.icloud_calendar };
}

async function saveError(supabase: SupabaseClient, userId: string, err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  await supabase.from("agenda_sync").update({ last_error: msg.slice(0, 500) }).eq("user_id", userId);
}

const uid = (kind: string, id: string) => `crm-${kind}-${id}${UID_DOMAIN}`;
const hrefFor = (conn: Conn, kind: string, id: string) => `${conn.calendar}crm-${kind}-${id}.ics`;

function parseCrmUid(u: string) {
  const m = u.match(/^crm-(visita|tarefa|compromisso)-([0-9a-f-]{36})@/i);
  return m ? { kind: m[1].toLowerCase() as "visita" | "tarefa" | "compromisso", id: m[2] } : null;
}

// ---------- Conteúdo dos eventos ----------

type VisitRow = {
  id: string;
  scheduled_at: string;
  status: string;
  confirmed_at: string | null;
  icloud_href: string | null;
  leads: { id: string; name: string; phone: string | null } | null;
  properties: { code: string; title: string; street: string | null; number: string | null; neighborhood: string | null; city: string | null } | null;
};

export function visitEvent(v: Omit<VisitRow, "icloud_href" | "status">): IcsEventInput {
  const p = v.properties;
  const start = new Date(v.scheduled_at);
  const address = p ? [p.street, p.number, p.neighborhood, p.city].filter(Boolean).join(", ") : "";
  const site = siteUrl();
  return {
    uid: uid("visita", v.id),
    start,
    end: new Date(start.getTime() + 60 * 60 * 1000),
    summary: `Visita: ${v.leads?.name ?? "cliente"}${p ? ` · ${p.code}` : ""}`,
    location: address || null,
    description: [
      p ? `Imóvel: ${p.code} · ${p.title}` : null,
      v.leads?.phone ? `Cliente: ${v.leads.name} · ${v.leads.phone}` : null,
      v.confirmed_at ? "Presença confirmada" : "Aguardando confirmação do cliente",
      site && v.leads ? `${site}/leads/${v.leads.id}` : null,
    ]
      .filter(Boolean)
      .join("\n"),
    url: site && v.leads ? `${site}/leads/${v.leads.id}` : null,
    alarmMinutes: 60,
  };
}

type TaskRow = {
  id: string;
  type: string;
  content: string;
  due_at: string | null;
  done: boolean;
  icloud_href: string | null;
  leads: { id: string; name: string } | null;
};

export function taskEvent(t: Pick<TaskRow, "id" | "content" | "leads"> & { due_at: string }): IcsEventInput {
  const start = new Date(t.due_at);
  const site = siteUrl();
  return {
    uid: uid("tarefa", t.id),
    start,
    end: new Date(start.getTime() + 30 * 60 * 1000),
    summary: `Tarefa: ${t.content.slice(0, 80)}${t.leads ? ` · ${t.leads.name}` : ""}`,
    description: [t.content, site && t.leads ? `${site}/leads/${t.leads.id}` : null].filter(Boolean).join("\n"),
    url: site && t.leads ? `${site}/leads/${t.leads.id}` : null,
    alarmMinutes: 15,
  };
}

export type CalendarEventRow = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  location: string | null;
  notes: string | null;
  origin: "crm" | "iphone";
  icloud_href: string | null;
  icloud_key: string | null;
};

export function compromissoEvent(e: Pick<CalendarEventRow, "id" | "title" | "starts_at" | "ends_at" | "all_day" | "location" | "notes">): IcsEventInput {
  const start = new Date(e.starts_at);
  return {
    uid: uid("compromisso", e.id),
    start,
    end: e.ends_at ? new Date(e.ends_at) : new Date(start.getTime() + (e.all_day ? DAY : 60 * 60 * 1000)),
    allDay: e.all_day,
    summary: e.title,
    location: e.location,
    description: e.notes,
    alarmMinutes: 30,
  };
}

const VISIT_SELECT =
  "id, scheduled_at, status, confirmed_at, icloud_href, leads(id, name, phone), properties(code, title, street, number, neighborhood, city)";

// ---------- CRM → iPhone ----------

/** Envia (ou remove) a visita na agenda do iPhone. Nunca lança erro. */
export async function pushVisit(supabase: SupabaseClient, visitId: string) {
  const conn = await getConnection(supabase);
  if (!conn) return;
  try {
    const { data: v } = await supabase.from("visits").select(VISIT_SELECT).eq("id", visitId).maybeSingle<VisitRow>();
    if (!v) return;
    if (v.status !== "agendada") {
      // Realizada, cancelada ou falta: some da agenda se ainda não aconteceu; se já passou, fica como registro.
      if (v.icloud_href && (v.status === "cancelada" || new Date(v.scheduled_at).getTime() > Date.now())) {
        await deleteEvent(conn.auth, v.icloud_href);
        await supabase.from("visits").update({ icloud_href: null }).eq("id", v.id);
      }
      return;
    }
    const href = v.icloud_href ?? hrefFor(conn, "visita", v.id);
    await putEvent(conn.auth, href, calendarIcs([visitEvent(v)]));
    if (v.icloud_href !== href) await supabase.from("visits").update({ icloud_href: href }).eq("id", v.id);
  } catch (err) {
    await saveError(supabase, conn.userId, err);
  }
}

/** Envia (ou remove) uma tarefa com data. Tarefa concluída sai da agenda. */
export async function pushTask(supabase: SupabaseClient, activityId: string) {
  const conn = await getConnection(supabase);
  if (!conn) return;
  try {
    const { data: t } = await supabase
      .from("activities")
      .select("id, type, content, due_at, done, icloud_href, leads(id, name)")
      .eq("id", activityId)
      .maybeSingle<TaskRow>();
    if (!t) return;
    if (t.type !== "tarefa" || !t.due_at || t.done) {
      if (t.icloud_href) {
        await deleteEvent(conn.auth, t.icloud_href);
        await supabase.from("activities").update({ icloud_href: null }).eq("id", t.id);
      }
      return;
    }
    const href = t.icloud_href ?? hrefFor(conn, "tarefa", t.id);
    await putEvent(conn.auth, href, calendarIcs([taskEvent({ ...t, due_at: t.due_at })]));
    if (t.icloud_href !== href) await supabase.from("activities").update({ icloud_href: href }).eq("id", t.id);
  } catch (err) {
    await saveError(supabase, conn.userId, err);
  }
}

export async function pushCompromisso(supabase: SupabaseClient, eventId: string) {
  const conn = await getConnection(supabase);
  if (!conn) return;
  try {
    const { data: e } = await supabase.from("calendar_events").select("*").eq("id", eventId).maybeSingle<CalendarEventRow>();
    if (!e || e.origin !== "crm") return;
    const href = e.icloud_href ?? hrefFor(conn, "compromisso", e.id);
    await putEvent(conn.auth, href, calendarIcs([compromissoEvent(e)]));
    if (e.icloud_href !== href) {
      await supabase.from("calendar_events").update({ icloud_href: href, icloud_key: `${href}#` }).eq("id", e.id);
    }
  } catch (err) {
    await saveError(supabase, conn.userId, err);
  }
}

/** Apaga um evento do iCloud pelo endereço (usado ao excluir no CRM). */
export async function removeFromICloud(supabase: SupabaseClient, href: string | null) {
  if (!href) return;
  const conn = await getConnection(supabase);
  if (!conn) return;
  try {
    await deleteEvent(conn.auth, href);
  } catch (err) {
    await saveError(supabase, conn.userId, err);
  }
}

/** Ao conectar: manda para o iPhone tudo o que está para acontecer. */
export async function pushAllUpcoming(supabase: SupabaseClient) {
  const since = new Date(Date.now() - DAY).toISOString();
  const [{ data: visits }, { data: tasks }, { data: events }] = await Promise.all([
    supabase.from("visits").select("id").eq("status", "agendada").gte("scheduled_at", since).limit(300),
    supabase.from("activities").select("id").eq("type", "tarefa").eq("done", false).gte("due_at", since).limit(300),
    supabase.from("calendar_events").select("id").eq("origin", "crm").gte("starts_at", since).limit(300),
  ]);
  const jobs: (() => Promise<void>)[] = [
    ...(visits ?? []).map((v) => () => pushVisit(supabase, v.id)),
    ...(tasks ?? []).map((t) => () => pushTask(supabase, t.id)),
    ...(events ?? []).map((e) => () => pushCompromisso(supabase, e.id)),
  ];
  for (let i = 0; i < jobs.length; i += 5) await Promise.all(jobs.slice(i, i + 5).map((j) => j()));
}

// ---------- iPhone → CRM ----------

export type PullResult = {
  connected: boolean;
  lastPullAt: string | null;
  error: string | null;
  /** Só quando a leitura rodou agora: o que veio do iCloud */
  report?: { calendars: { name: string; events: number | null }[]; others: number };
};

const fmtBr = (d: Date) => d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
const moved = (a: Date, b: string | null) => !b || Math.abs(a.getTime() - new Date(b).getTime()) > 60000;

/**
 * Lê a agenda do iPhone e atualiza o CRM. Roda no máximo a cada 2 minutos, a não ser com force.
 */
export async function pullFromICloud(supabase: SupabaseClient, opts: { force?: boolean } = {}): Promise<PullResult> {
  const row = await getAgendaRow(supabase);
  const conn = await getConnection(supabase);
  if (!row || !conn) return { connected: false, lastPullAt: null, error: null };
  const fresh = row.last_pull_at && Date.now() - new Date(row.last_pull_at).getTime() < PULL_EVERY_MS;
  if (fresh && !opts.force) return { connected: true, lastPullAt: row.last_pull_at, error: row.last_error };

  // Marca antes, para duas abas abertas não sincronizarem juntas
  const startedAt = new Date().toISOString();
  await supabase.from("agenda_sync").update({ last_pull_at: startedAt }).eq("user_id", conn.userId);

  try {
    const from = new Date(Date.now() - DAY);
    const to = new Date(Date.now() + 90 * DAY);
    const calendars = await listCalendars(conn.auth, conn.home);
    // A agenda do CRM sempre entra, mesmo se a listagem não a trouxer
    if (!calendars.some((c) => c.href === conn.calendar)) calendars.push({ href: conn.calendar, name: "CRM Imobiliário" });
    const results = await Promise.allSettled(calendars.map((c) => eventsInRange(conn.auth, c.href, from, to)));
    const allOk = results.every((r) => r.status === "fulfilled");
    const report: NonNullable<PullResult["report"]> = {
      calendars: calendars.map((c, i) => {
        const r = results[i];
        return { name: c.name || "(sem nome)", events: r.status === "fulfilled" ? r.value.length : null };
      }),
      others: 0,
    };

    const crm = { visita: new Map<string, ParsedEvent>(), tarefa: new Map<string, ParsedEvent>(), compromisso: new Map<string, ParsedEvent>() };
    const others: { key: string; href: string; ev: ParsedEvent }[] = [];
    for (const r of results) {
      if (r.status !== "fulfilled") continue;
      for (const item of r.value) {
        for (const ev of parseIcs(item.ics)) {
          const mine = parseCrmUid(ev.uid);
          if (mine) crm[mine.kind].set(mine.id, ev);
          else if (!ev.cancelled) others.push({ key: `${item.href}#${ev.recurrenceId ?? ""}`, href: item.href, ev });
        }
      }
    }

    await pullVisits(supabase, conn, crm.visita, from, to);
    await pullTasks(supabase, conn, crm.tarefa, from, to);
    await pullCompromissos(supabase, conn, crm.compromisso, from, to);
    const saveError = await pullOthers(supabase, conn, others, from, to, allOk);
    report.others = others.length;

    const failed = results.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
    const error = failed
      ? String(failed.reason instanceof Error ? failed.reason.message : failed.reason)
      : saveError
        ? `Erro ao salvar compromissos do iPhone: ${saveError}`
        : calendars.length <= 1
          ? `Só encontrei a agenda do CRM no iCloud. Resposta do iCloud: ${lastListDebug}`
          : null;
    await supabase.from("agenda_sync").update({ last_error: error }).eq("user_id", conn.userId);
    return { connected: true, lastPullAt: startedAt, error, report };
  } catch (err) {
    await saveError(supabase, conn.userId, err);
    return { connected: true, lastPullAt: startedAt, error: err instanceof Error ? err.message : String(err) };
  }
}

/** Evento do CRM que não veio na busca: confere direto se foi apagado ou só mudou de data. */
async function lookup(conn: Conn, href: string): Promise<ParsedEvent | null | "erro"> {
  try {
    const ics = await getEvent(conn.auth, href);
    if (ics === null) return null;
    return parseIcs(ics)[0] ?? null;
  } catch {
    return "erro";
  }
}

async function pullVisits(supabase: SupabaseClient, conn: Conn, found: Map<string, ParsedEvent>, from: Date, to: Date) {
  const { data: inWindow } = await supabase
    .from("visits")
    .select("id, lead_id, scheduled_at, icloud_href")
    .eq("status", "agendada")
    .not("icloud_href", "is", null)
    .gte("scheduled_at", from.toISOString())
    .lte("scheduled_at", to.toISOString());
  const ids = [...found.keys()];
  const { data: foundRows } = ids.length
    ? await supabase.from("visits").select("id, lead_id, scheduled_at, icloud_href").eq("status", "agendada").in("id", ids)
    : { data: [] };
  const rows = new Map([...(inWindow ?? []), ...(foundRows ?? [])].map((v) => [v.id as string, v]));

  for (const v of rows.values()) {
    let ev: ParsedEvent | null | "erro" | undefined = found.get(v.id);
    if (!ev) ev = await lookup(conn, v.icloud_href as string);
    if (ev === "erro") continue;
    if (ev === null || ev.cancelled) {
      await supabase.from("visits").update({ status: "cancelada", icloud_href: null }).eq("id", v.id);
      await supabase.from("activities").insert({ lead_id: v.lead_id, type: "visita", content: "Visita apagada na agenda do iPhone (marcada como cancelada)", done: true });
    } else if (moved(ev.start, v.scheduled_at)) {
      await supabase.from("visits").update({ scheduled_at: ev.start.toISOString() }).eq("id", v.id);
      await supabase.from("activities").insert({ lead_id: v.lead_id, type: "visita", content: `Visita remarcada no iPhone para ${fmtBr(ev.start)}`, done: true });
    }
  }
}

async function pullTasks(supabase: SupabaseClient, conn: Conn, found: Map<string, ParsedEvent>, from: Date, to: Date) {
  const { data: inWindow } = await supabase
    .from("activities")
    .select("id, due_at, icloud_href")
    .eq("type", "tarefa")
    .eq("done", false)
    .not("icloud_href", "is", null)
    .gte("due_at", from.toISOString())
    .lte("due_at", to.toISOString());
  const ids = [...found.keys()];
  const { data: foundRows } = ids.length
    ? await supabase.from("activities").select("id, due_at, icloud_href").eq("type", "tarefa").eq("done", false).in("id", ids)
    : { data: [] };
  const rows = new Map([...(inWindow ?? []), ...(foundRows ?? [])].map((t) => [t.id as string, t]));

  for (const t of rows.values()) {
    let ev: ParsedEvent | null | "erro" | undefined = found.get(t.id);
    if (!ev) ev = await lookup(conn, t.icloud_href as string);
    if (ev === "erro") continue;
    if (ev === null || ev.cancelled) {
      // Apagou no iPhone = tarefa resolvida
      await supabase.from("activities").update({ done: true, icloud_href: null }).eq("id", t.id);
    } else if (moved(ev.start, t.due_at)) {
      await supabase.from("activities").update({ due_at: ev.start.toISOString() }).eq("id", t.id);
    }
  }
}

async function pullCompromissos(supabase: SupabaseClient, conn: Conn, found: Map<string, ParsedEvent>, from: Date, to: Date) {
  const { data: inWindow } = await supabase
    .from("calendar_events")
    .select("*")
    .eq("origin", "crm")
    .not("icloud_href", "is", null)
    .gte("starts_at", from.toISOString())
    .lte("starts_at", to.toISOString())
    .returns<CalendarEventRow[]>();
  const ids = [...found.keys()];
  const { data: foundRows } = ids.length
    ? await supabase.from("calendar_events").select("*").eq("origin", "crm").in("id", ids).returns<CalendarEventRow[]>()
    : { data: [] as CalendarEventRow[] };
  const rows = new Map([...(inWindow ?? []), ...(foundRows ?? [])].map((e) => [e.id, e]));

  for (const e of rows.values()) {
    let ev: ParsedEvent | null | "erro" | undefined = found.get(e.id);
    if (!ev) ev = await lookup(conn, e.icloud_href as string);
    if (ev === "erro") continue;
    if (ev === null || ev.cancelled) {
      await supabase.from("calendar_events").delete().eq("id", e.id);
    } else if (moved(ev.start, e.starts_at) || ev.summary !== e.title || (ev.location ?? null) !== e.location) {
      await supabase
        .from("calendar_events")
        .update({ title: ev.summary || e.title, starts_at: ev.start.toISOString(), ends_at: ev.end?.toISOString() ?? null, all_day: ev.allDay, location: ev.location })
        .eq("id", e.id);
    }
  }
}

async function pullOthers(
  supabase: SupabaseClient,
  conn: Conn,
  items: { key: string; href: string; ev: ParsedEvent }[],
  from: Date,
  to: Date,
  allOk: boolean,
): Promise<string | null> {
  let saveError: string | null = null;
  if (items.length) {
    const rows = items.map(({ key, href, ev }) => ({
      created_by: conn.userId,
      origin: "iphone",
      icloud_key: key,
      icloud_href: href,
      title: ev.summary || "(sem título)",
      starts_at: ev.start.toISOString(),
      ends_at: ev.end?.toISOString() ?? null,
      all_day: ev.allDay,
      location: ev.location,
      notes: ev.description?.slice(0, 2000) ?? null,
    }));
    for (let i = 0; i < rows.length; i += 200) {
      const { error } = await supabase.from("calendar_events").upsert(rows.slice(i, i + 200), { onConflict: "created_by,icloud_key" });
      if (error) saveError = error.message;
    }
  }
  // Compromissos que sumiram do iPhone somem do CRM (só se todas as agendas foram lidas)
  if (!allOk || saveError) return saveError;
  const seen = new Set(items.map((i) => i.key));
  const { data: existing } = await supabase
    .from("calendar_events")
    .select("id, icloud_key")
    .eq("origin", "iphone")
    .gte("starts_at", from.toISOString())
    .lte("starts_at", to.toISOString());
  const gone = (existing ?? []).filter((e) => !seen.has(e.icloud_key as string)).map((e) => e.id as string);
  for (let i = 0; i < gone.length; i += 100) {
    await supabase.from("calendar_events").delete().in("id", gone.slice(i, i + 100));
  }
  return null;
}
