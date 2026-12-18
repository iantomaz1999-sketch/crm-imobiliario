import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { scheduleVisit, updateVisit, deleteVisit, confirmVisit } from "@/app/actions/crm";
import WhatsAppSend from "@/components/whatsapp-send";
import { brand } from "@/lib/brand";
import { pullFromICloud, type CalendarEventRow } from "@/lib/agenda-sync";
import { createCompromisso, deleteCompromisso, syncNow } from "@/app/actions/agenda";
import { VISIT_INTEREST_LABELS, VISIT_STATUS_LABELS, type Lead, type Property, type Visit } from "@/lib/types";

const TZ = "America/Sao_Paulo";
const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", timeZone: TZ });
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const fmtFull = (iso: string) => `${fmtDay(iso)} às ${fmtTime(iso)}`;

function nowMs() {
  return Date.now();
}

/** Link do Google Agenda com o evento já preenchido (1 hora). */
function googleCalendar(v: Visit, title: string, address: string) {
  const start = new Date(v.scheduled_at);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const q = new URLSearchParams({ action: "TEMPLATE", text: title, dates: `${f(start)}/${f(end)}`, location: address });
  return `https://calendar.google.com/calendar/render?${q}`;
}

type VisitLead = Pick<Lead, "id" | "name" | "phone">;
type VisitProperty = Pick<
  Property,
  "id" | "code" | "title" | "slug" | "street" | "number" | "neighborhood" | "city" | "owner_name" | "owner_phone"
>;

export default async function AgendaPage({ searchParams }: PageProps<"/agenda">) {
  const { ler } = await searchParams;
  const { supabase } = await requireUser();
  // Traz o que mudou na agenda do iPhone (no máximo a cada 2 minutos, ou na hora pelo botão Sincronizar)
  const sync = await pullFromICloud(supabase, { force: Boolean(ler) });
  const now = nowMs();
  const since = new Date(now - 30 * 86400000).toISOString();
  const { data: compromissos } = await supabase
    .from("calendar_events")
    .select("*")
    .gte("starts_at", new Date(now - 86400000).toISOString())
    .lte("starts_at", new Date(now + 30 * 86400000).toISOString())
    .order("starts_at")
    .limit(200)
    .returns<CalendarEventRow[]>();
  const { data: visits } = await supabase
    .from("visits")
    .select("*")
    .gte("scheduled_at", since)
    .order("scheduled_at")
    .returns<Visit[]>();
  const leadIds = [...new Set((visits ?? []).map((v) => v.lead_id))];
  const propIds = [...new Set((visits ?? []).map((v) => v.property_id).filter(Boolean))] as string[];
  const [{ data: leads }, { data: props }, { data: allLeads }] = await Promise.all([
    supabase.from("leads").select("id, name, phone").in("id", leadIds).returns<VisitLead[]>(),
    supabase
      .from("properties")
      .select("id, code, title, slug, street, number, neighborhood, city, owner_name, owner_phone")
      .in("id", propIds)
      .returns<VisitProperty[]>(),
    supabase.from("leads").select("id, name").order("updated_at", { ascending: false }).limit(300).returns<VisitLead[]>(),
  ]);
  const leadOf = (id: string) => leads?.find((l) => l.id === id);
  const propOf = (id: string | null) => props?.find((p) => p.id === id);

  const upcoming = (visits ?? []).filter((v) => v.status === "agendada" && new Date(v.scheduled_at).getTime() >= now - 2 * 3600000);
  const pending = (visits ?? []).filter((v) => v.status === "agendada" && new Date(v.scheduled_at).getTime() < now - 2 * 3600000);
  const done = (visits ?? []).filter((v) => v.status !== "agendada").reverse().slice(0, 20);

  const groups = new Map<string, Visit[]>();
  for (const v of upcoming) {
    const k = fmtDay(v.scheduled_at);
    groups.set(k, [...(groups.get(k) ?? []), v]);
  }

  function Card({ v, feedback }: { v: Visit; feedback?: boolean }) {
    const lead = leadOf(v.lead_id);
    const p = propOf(v.property_id);
    const address = p ? [p.street, p.number, p.neighborhood, p.city].filter(Boolean).join(", ") : "";
    const when = fmtFull(v.scheduled_at);
    const first = lead?.name.split(" ")[0] ?? "";
    const toClient = `Oi, ${first}! Passando para confirmar nossa visita ${when}${p ? ` ao imóvel ${p.title}` : ""}${address ? ` (${address})` : ""}. Pode me confirmar sua presença? Qualquer imprevisto, me avise por aqui. ${brand.shortName}`;
    const toOwner = p
      ? `Olá${p.owner_name ? `, ${p.owner_name.split(" ")[0]}` : ""}! Aqui é o ${brand.shortName}. Tenho uma visita agendada ao seu imóvel (${p.code}) ${when}. Tudo certo para esse horário?`
      : "";
    return (
      <li className="space-y-2 rounded-xl bg-white p-3 text-sm ring-1 ring-slate-200">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-base font-semibold">{fmtTime(v.scheduled_at)}</span>
          {lead && (
            <Link href={`/leads/${lead.id}`} className="font-medium hover:underline">
              {lead.name}
            </Link>
          )}
          {p && (
            <Link href={`/imoveis/${p.id}`} className="text-slate-600 hover:underline">
              {p.code} · {p.title}
            </Link>
          )}
          {feedback && <span className="text-xs text-slate-500">{fmtDay(v.scheduled_at)}</span>}
          {!feedback && (
            <span
              className={`ml-auto rounded-full px-2 py-0.5 text-xs font-medium ${
                v.confirmed_at ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"
              }`}
            >
              {v.confirmed_at ? "Presença confirmada" : "Aguardando confirmação"}
            </span>
          )}
        </div>
        {address && <p className="text-xs text-slate-500">{address}</p>}
        {!feedback && (
          <div className="flex flex-wrap gap-2">
            <WhatsAppSend
              phone={lead?.phone ?? null}
              text={toClient}
              leadId={lead?.id}
              label={v.confirmed_at ? "Lembrar cliente" : "Pedir confirmação"}
            />
            <form action={confirmVisit}>
              <input type="hidden" name="id" value={v.id} />
              <input type="hidden" name="confirmed" value={v.confirmed_at ? "0" : "1"} />
              <button className="btn-ghost">{v.confirmed_at ? "Desfazer confirmação" : "Cliente confirmou"}</button>
            </form>
            {p && <WhatsAppSend phone={p.owner_phone} text={toOwner} label="Avisar proprietário" />}
            <a className="btn-ghost" target="_blank" rel="noreferrer" href={googleCalendar(v, `Visita: ${lead?.name ?? ""}${p ? ` · ${p.code}` : ""}`, address)}>
              Google Agenda
            </a>
          </div>
        )}
        <form action={updateVisit} className="flex flex-wrap gap-2">
          <input type="hidden" name="id" value={v.id} />
          <select className="input w-auto" name="status" defaultValue="realizada">
            <option value="realizada">Realizada</option>
            <option value="nao_compareceu">Cliente não foi</option>
            <option value="cancelada">Cancelada</option>
          </select>
          <select className="input w-auto" name="interest" defaultValue="">
            <option value="">Interesse...</option>
            {Object.entries(VISIT_INTEREST_LABELS).map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </select>
          <input className="input min-w-40 flex-1" name="feedback" placeholder="Como foi a visita?" />
          <button className="btn-ghost">Registrar</button>
        </form>
      </li>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold">Agenda de visitas</h1>
        {sync.connected ? (
          <form action={syncNow} className="ml-auto flex items-center gap-2 text-xs text-slate-500">
            <span>
              iPhone conectado{sync.lastPullAt ? ` · lido às ${fmtTime(sync.lastPullAt)}` : ""}
              {sync.error && <span className="text-amber-700"> · aviso: {sync.error}</span>}
            </span>
            <button className="btn-ghost">Sincronizar</button>
          </form>
        ) : (
          <Link href="/configuracoes/agenda" className="btn-ghost ml-auto">
            Conectar agenda do iPhone
          </Link>
        )}
      </div>

      {sync.report && (
        <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">
          Lido do iPhone agora: {sync.report.calendars.length} agenda(s) do iCloud
          {sync.report.calendars.length > 0 &&
            ` (${sync.report.calendars.map((c) => `${c.name}: ${c.events ?? "erro"}`).join(", ")})`}
          {" · "}
          {sync.report.others} compromisso(s) do iPhone nos próximos 90 dias.
        </p>
      )}

      <form action={scheduleVisit} className="grid gap-2 rounded-xl bg-white p-3 ring-1 ring-slate-200 sm:grid-cols-[1fr_1fr_1fr_auto]">
        <input type="hidden" name="back" value="agenda" />
        <select className="input" name="lead_id" required defaultValue="">
          <option value="" disabled>Cliente...</option>
          {allLeads?.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
        <PropertySelect />
        <input className="input" name="scheduled_at" type="datetime-local" required aria-label="Data e hora" />
        <button className="btn">Agendar</button>
      </form>

      {pending.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold text-amber-800">Como foram estas visitas? ({pending.length})</h2>
          <ul className="space-y-2">{pending.map((v) => <Card key={v.id} v={v} feedback />)}</ul>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="font-semibold">Próximas visitas</h2>
        {upcoming.length === 0 && <p className="text-sm text-slate-500">Nenhuma visita agendada.</p>}
        {[...groups.entries()].map(([day, list]) => (
          <div key={day} className="space-y-2">
            <h3 className="text-sm font-medium capitalize text-slate-600">{day}</h3>
            <ul className="space-y-2">{list.map((v) => <Card key={v.id} v={v} />)}</ul>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Compromissos{sync.connected ? " (CRM e iPhone)" : ""}</h2>
        <form action={createCompromisso} className="grid gap-2 rounded-xl bg-white p-3 ring-1 ring-slate-200 sm:grid-cols-[2fr_1fr_auto_auto]">
          <input className="input" name="title" required placeholder="Ex.: Cartório, reunião com construtora..." />
          <input className="input" name="starts_at" type="datetime-local" required aria-label="Data e hora" />
          <select className="input w-auto" name="duration" defaultValue="60" aria-label="Duração">
            <option value="30">30 min</option>
            <option value="60">1 hora</option>
            <option value="90">1h30</option>
            <option value="120">2 horas</option>
            <option value="240">4 horas</option>
          </select>
          <button className="btn">Adicionar</button>
          <input className="input sm:col-span-2" name="location" placeholder="Local (opcional)" />
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" name="all_day" /> Dia inteiro
          </label>
        </form>
        {(compromissos ?? []).length === 0 && <p className="text-sm text-slate-500">Nenhum compromisso nos próximos 30 dias.</p>}
        <ul className="divide-y divide-slate-100 rounded-xl bg-white text-sm ring-1 ring-slate-200">
          {(compromissos ?? []).map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <span className="w-40 text-slate-500">
                {new Date(e.starts_at).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: TZ })}
                {e.all_day ? " · dia todo" : ` · ${fmtTime(e.starts_at)}`}
              </span>
              <span className="font-medium">{e.title}</span>
              {e.location && <span className="text-xs text-slate-500">{e.location}</span>}
              {e.origin === "iphone" ? (
                <span className="ml-auto rounded bg-slate-100 px-1.5 text-xs text-slate-600">iPhone</span>
              ) : (
                <form action={deleteCompromisso} className="ml-auto">
                  <input type="hidden" name="id" value={e.id} />
                  <button className="text-xs text-red-600 hover:underline">Excluir</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>

      {done.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Últimas visitas</h2>
          <ul className="divide-y divide-slate-100 rounded-xl bg-white text-sm ring-1 ring-slate-200">
            {done.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <span className="text-slate-500">{new Date(v.scheduled_at).toLocaleDateString("pt-BR", { timeZone: TZ })}</span>
                <span className="font-medium">{leadOf(v.lead_id)?.name}</span>
                <span className="text-slate-600">{propOf(v.property_id)?.code}</span>
                <span className="rounded bg-slate-100 px-1.5 text-xs">{VISIT_STATUS_LABELS[v.status]}</span>
                {v.interest && <span className="text-xs">{VISIT_INTEREST_LABELS[v.interest]}</span>}
                {v.feedback && <span className="w-full text-xs text-slate-500">{v.feedback}</span>}
                <form action={deleteVisit} className="ml-auto">
                  <input type="hidden" name="id" value={v.id} />
                  <button className="text-xs text-red-600 hover:underline">Excluir</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

async function PropertySelect() {
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("properties")
    .select("id, code, title")
    .in("status", ["ativo", "reservado"])
    .order("code")
    .returns<Pick<Property, "id" | "code" | "title">[]>();
  return (
    <select className="input" name="property_id" defaultValue="">
      <option value="">Imóvel...</option>
      {data?.map((p) => (
        <option key={p.id} value={p.id}>{p.code} · {p.title}</option>
      ))}
    </select>
  );
}
