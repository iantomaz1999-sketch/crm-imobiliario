import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { brl } from "@/lib/format";
import ConfirmButton from "@/components/confirm-button";
import { markConfirmationsSeen } from "@/app/actions/confirmation";
import { confirmationWhatsapp } from "@/lib/confirmation-message";
import WhatsAppSend from "@/components/whatsapp-send";
import { fillTemplate } from "@/lib/templates";
import { hasSearch, matchReasons } from "@/lib/match";
import { authorizationState, nextAnniversary } from "@/lib/captacao";
import {
  ACTIVITY_LABELS,
  CONFIRM_EVERY_DAYS,
  CONFIRMATION_LABELS,
  dealCommission,
  type Activity,
  type Deal,
  type Goal,
  type MessageTemplate,
  type Visit,
  type Funnel,
  type Lead,
  type Property,
  type PropertyConfirmation,
  type Stage,
} from "@/lib/types";

type ConfirmRow = PropertyConfirmation & { properties: { id: string; code: string; title: string } | null };
type ToConfirm = Pick<
  Property,
  "id" | "code" | "title" | "owner_name" | "owner_phone" | "confirm_token" | "confirmed_at" | "confirm_requested_at"
>;

type TaskRow = Activity & { leads: { id: string; name: string } | null };
type UnreadRow = { id: string; body: string | null; created_at: string; leads: { id: string; name: string } | null };
type VisitRow = Visit & {
  leads: { id: string; name: string; phone: string | null } | null;
  properties: { id: string; code: string } | null;
};
type NewProp = Pick<
  Property,
  "id" | "code" | "title" | "purpose" | "type" | "sale_price" | "rent_price" | "bedrooms" | "parking" | "neighborhood" | "city"
>;
type AuthProp = Pick<Property, "id" | "code" | "title" | "owner_name" | "owner_phone" | "authorization_until">;
type BirthLead = Pick<Lead, "id" | "name" | "phone" | "birth_date">;
type ClosedDeal = Pick<Deal, "id" | "kind" | "closed_at"> & { leads: { id: string; name: string; phone: string | null } | null };

/** Primeiro dia do mês de "hoje" (horário de Brasília), no formato AAAA-MM-01. */
function monthStart(tomorrow: Date) {
  const today = new Date(tomorrow.getTime() - 86_400_000);
  return today.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 8) + "01";
}

function daysAgo(iso: string, now: number) {
  return Math.floor((now - new Date(iso).getTime()) / 86_400_000);
}

function startOfTomorrowSP() {
  const now = new Date();
  const sp = new Date(now.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const offset = now.getTime() - sp.getTime();
  sp.setHours(24, 0, 0, 0);
  return new Date(sp.getTime() + offset);
}

export default async function Dashboard() {
  const { supabase } = await requireUser();
  const tomorrow = startOfTomorrowSP();
  const cutoff = new Date(tomorrow.getTime() - (CONFIRM_EVERY_DAYS + 1) * 86_400_000).toISOString();
  const [
    { data: funnels },
    { data: stages },
    { data: leads },
    { data: tasks },
    { count: activeProps },
    { count: draftProps },
    { data: answers },
    { data: toConfirmRaw },
    { data: recentContacts },
    { data: templates },
    { data: todayVisits },
    { data: deals },
    { data: goal },
    { data: unread },
    { data: newProps },
    { data: searchLeads },
    { data: authProps },
    { data: birthLeads },
    { data: closedDeals },
  ] = await Promise.all([
      supabase.from("funnels").select("*").eq("archived", false).order("position").returns<Funnel[]>(),
      supabase.from("stages").select("*").order("position").returns<Stage[]>(),
      supabase
        .from("leads")
        .select("id, name, funnel_id, stage_id, updated_at, created_at, stage_changed_at, budget, phone")
        .returns<Lead[]>(),
      supabase
        .from("activities")
        .select("*, leads(id, name)")
        .in("type", ["tarefa", "visita"])
        .eq("done", false)
        .lt("due_at", tomorrow.toISOString())
        .order("due_at")
        .limit(20)
        .returns<TaskRow[]>(),
      supabase.from("properties").select("id", { count: "exact", head: true }).eq("status", "ativo"),
      supabase.from("properties").select("id", { count: "exact", head: true }).eq("status", "rascunho"),
      supabase
        .from("property_confirmations")
        .select("*, properties(id, code, title)")
        .eq("seen", false)
        .order("created_at", { ascending: false })
        .limit(20)
        .returns<ConfirmRow[]>(),
      supabase
        .from("properties")
        .select("id, code, title, owner_name, owner_phone, confirm_token, confirmed_at, confirm_requested_at")
        .in("status", ["ativo", "reservado"])
        .or(`confirmed_at.is.null,confirmed_at.lt.${cutoff}`)
        .order("confirmed_at", { ascending: true, nullsFirst: true })
        .limit(30)
        .returns<ToConfirm[]>(),
      supabase
        .from("activities")
        .select("lead_id, created_at")
        .neq("type", "mudanca_etapa")
        .gte("created_at", new Date(tomorrow.getTime() - 90 * 86_400_000).toISOString())
        .order("created_at", { ascending: false })
        .limit(5000)
        .returns<{ lead_id: string; created_at: string }[]>(),
      supabase.from("message_templates").select("*").order("position").returns<MessageTemplate[]>(),
      supabase
        .from("visits")
        .select("*, leads(id, name, phone), properties(id, code)")
        .eq("status", "agendada")
        .gte("scheduled_at", new Date(tomorrow.getTime() - 86_400_000).toISOString())
        .lt("scheduled_at", new Date(tomorrow.getTime() + 86_400_000).toISOString())
        .order("scheduled_at")
        .returns<VisitRow[]>(),
      supabase.from("deals").select("*").neq("status", "cancelado").returns<Deal[]>(),
      supabase.from("goals").select("*").eq("month", monthStart(tomorrow)).maybeSingle<Goal>(),
      supabase
        .from("whatsapp_messages")
        .select("id, body, created_at, leads(id, name)")
        .eq("direction", "in")
        .eq("read", false)
        .order("created_at", { ascending: false })
        .limit(50)
        .returns<UnreadRow[]>(),
      supabase
        .from("properties")
        .select("id, code, title, purpose, type, sale_price, rent_price, bedrooms, parking, neighborhood, city")
        .eq("status", "ativo")
        .gte("created_at", new Date(tomorrow.getTime() - 8 * 86_400_000).toISOString())
        .order("created_at", { ascending: false })
        .limit(20)
        .returns<NewProp[]>(),
      supabase
        .from("leads")
        .select("id, stage_id, want_purpose, want_types, want_min_price, budget, want_min_bedrooms, want_min_parking, want_neighborhoods, want_city")
        .limit(3000)
        .returns<Lead[]>(),
      supabase
        .from("properties")
        .select("id, code, title, owner_name, owner_phone, authorization_until")
        .in("status", ["ativo", "reservado"])
        .not("authorization_until", "is", null)
        .lte("authorization_until", new Date(tomorrow.getTime() + 15 * 86_400_000).toISOString().slice(0, 10))
        .order("authorization_until")
        .limit(20)
        .returns<AuthProp[]>(),
      supabase.from("leads").select("id, name, phone, birth_date").not("birth_date", "is", null).returns<BirthLead[]>(),
      supabase
        .from("deals")
        .select("id, kind, closed_at, leads(id, name, phone)")
        .eq("status", "fechado")
        .not("closed_at", "is", null)
        .returns<ClosedDeal[]>(),
    ]);
  const unreadByLead = new Map<string, { lead: { id: string; name: string }; count: number; last: string; body: string | null }>();
  for (const m of unread ?? []) {
    if (!m.leads) continue;
    const cur = unreadByLead.get(m.leads.id);
    if (cur) cur.count++;
    else unreadByLead.set(m.leads.id, { lead: m.leads, count: 1, last: m.created_at, body: m.body });
  }
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";

  const now = tomorrow.getTime() - 86_400_000; // início de hoje, estável por requisição
  const stageById = new Map((stages ?? []).map((s) => [s.id, s]));
  const open = (leads ?? []).filter((l) => stageById.get(l.stage_id)?.kind === "open");
  // Último contato = atividade mais recente (ou a entrada na etapa, o que for mais novo)
  const lastContact = new Map<string, string>();
  for (const a of recentContacts ?? []) if (!lastContact.has(a.lead_id)) lastContact.set(a.lead_id, a.created_at);
  const stale = open
    .map((l) => {
      const last = [lastContact.get(l.id), l.stage_changed_at, l.created_at].filter(Boolean).sort().at(-1)!;
      const limit = stageById.get(l.stage_id)?.followup_days ?? 3;
      return { ...l, idle: daysAgo(last, now), limit };
    })
    .filter((l) => l.idle >= l.limit)
    .sort((a, b) => b.idle - b.limit - (a.idle - a.limit))
    .slice(0, 10);
  const followupText = (l: Pick<Lead, "name" | "stage_id">) => {
    const t =
      (templates ?? []).find((x) => x.stage_id === l.stage_id) ??
      (templates ?? []).find((x) => x.name === "Retomar contato");
    return fillTemplate(t?.body ?? "Oi, {nome}, tudo bem? Passando para saber como posso te ajudar.", { nome: l.name });
  };

  // Comissões e metas do mês
  const month = monthStart(tomorrow);
  const closed = (deals ?? []).filter((d) => d.status === "fechado");
  const closedMonth = closed.filter((d) => (d.closed_at ?? "") >= month);
  const commissionMonth = closedMonth.reduce((s, d) => s + dealCommission(d), 0);
  const toReceive = closed.reduce((s, d) => s + Math.max(0, dealCommission(d) - d.commission_received), 0);
  const inProgress = (deals ?? []).filter((d) => d.status === "em_andamento");
  const newThisWeek = (leads ?? []).filter((l) => daysAgo(l.created_at, now) < 7).length;
  const wonThisMonth = (leads ?? []).filter((l) => {
    const s = stageById.get(l.stage_id);
    return s?.kind === "won" && daysAgo(l.updated_at, now) < 30;
  }).length;

  // Esconde quem já recebeu pedido nos últimos 3 dias (aguardando resposta)
  const toConfirm = (toConfirmRaw ?? []).filter(
    (p) => !p.confirm_requested_at || daysAgo(p.confirm_requested_at, now) >= 3,
  );
  const waiting = (toConfirmRaw ?? []).length - toConfirm.length;

  // Imóveis novos (últimos 7 dias) que combinam com clientes em andamento
  const openSearch = (searchLeads ?? []).filter((l) => stageById.get(l.stage_id)?.kind === "open" && hasSearch(l));
  const newMatches = (newProps ?? [])
    .map((p) => ({ p, n: openSearch.filter((l) => matchReasons(p, l)).length }))
    .filter((m) => m.n > 0);

  // Pós-venda: aniversários do cliente e da compra nos próximos 7 dias
  const todayStr = new Date(now).toLocaleDateString("en-CA", { timeZone: "UTC" });
  const tplBody = (name: string, fallback: string) => (templates ?? []).find((t) => t.name === name)?.body ?? fallback;
  const postSale = [
    ...(birthLeads ?? []).map((l) => {
      const a = nextAnniversary(l.birth_date!, todayStr);
      return {
        key: `b${l.id}`,
        lead: l,
        days: a.days,
        what: `Aniversário (${a.years} anos)`,
        text: fillTemplate(tplBody("Feliz aniversário", "Feliz aniversário, {nome}! 🎉 Conte sempre comigo! {corretor}"), { nome: l.name }),
      };
    }),
    ...(closedDeals ?? [])
      .filter((d) => d.leads)
      .map((d) => {
        const a = nextAnniversary(d.closed_at!, todayStr);
        return {
          key: `d${d.id}`,
          lead: d.leads!,
          days: a.days,
          what: `${a.years} ano(s) da ${d.kind === "locacao" ? "locação" : "compra"}`,
          years: a.years,
          text: fillTemplate(
            tplBody("Aniversário da compra", "Oi, {nome}! Hoje faz mais um ano que você conquistou seu imóvel. 🏡 Parabéns! {corretor}"),
            { nome: d.leads!.name },
          ),
        };
      })
      .filter((x) => x.years > 0),
  ]
    .filter((x) => x.days <= 7)
    .sort((a, b) => a.days - b.days);

  // Autorizações de venda vencidas ou vencendo em 15 dias
  const authAlerts = (authProps ?? []).map((p) => ({ p, a: authorizationState(p.authorization_until, todayStr) }));

  const stats = [
    { label: "Leads em andamento", value: open.length, href: null },
    { label: "Novos nos últimos 7 dias", value: newThisWeek, href: null },
    { label: "Negócios fechados (30 dias)", value: Math.max(wonThisMonth, closedMonth.length), href: "/negocios" },
    { label: "Imóveis ativos", value: activeProps ?? 0, href: "/imoveis?status=ativo", note: draftProps ? `${draftProps} em rascunho` : null },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 lg:p-8">
      <header>
        <p className="text-sm text-slate-500">
          {new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" })}
        </p>
        <h1 className="font-display text-2xl font-semibold text-brand-900">Seu painel</h1>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => {
          const body = (
            <>
              <p className="text-3xl font-semibold text-brand-800">{s.value}</p>
              <p className="text-sm text-slate-600">{s.label}</p>
              {s.note && <p className="text-xs text-accent-700">{s.note}</p>}
            </>
          );
          return s.href ? (
            <Link key={s.label} href={s.href} className="card p-4 hover:ring-brand-300">{body}</Link>
          ) : (
            <div key={s.label} className="card p-4">{body}</div>
          );
        })}
      </div>

      <section className="card grid gap-4 p-4 sm:grid-cols-3">
        <GoalBar label="Comissão do mês" value={commissionMonth} target={goal?.commission_target ?? null} money />
        <GoalBar label="Negócios fechados no mês" value={closedMonth.length} target={goal?.deals_target ?? null} />
        <div>
          <p className="text-sm text-slate-600">Comissão a receber</p>
          <p className="text-2xl font-semibold text-brand-800">{brl(toReceive)}</p>
          <Link href="/negocios" className="text-xs text-brand-600 hover:underline">
            {inProgress.length} negócio(s) em andamento · definir metas
          </Link>
        </div>
      </section>

      {unreadByLead.size > 0 && (
        <section className="card border-l-4 border-[#25D366] p-4">
          <h2 className="mb-2 font-semibold text-brand-900">Mensagens novas no WhatsApp</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {[...unreadByLead.values()].map((u) => (
              <li key={u.lead.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <Link href={`/leads/${u.lead.id}`} className="font-medium hover:underline">{u.lead.name}</Link>
                  <p className="truncate text-xs text-slate-500">{u.body}</p>
                </div>
                <span className="rounded-full bg-[#25D366] px-2 py-0.5 text-xs font-semibold text-white">{u.count}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {todayVisits && todayVisits.length > 0 && (
        <section className="card p-4">
          <div className="mb-2 flex items-center">
            <h2 className="font-semibold text-brand-900">Visitas de hoje e amanhã</h2>
            <Link href="/agenda" className="ml-auto text-sm text-brand-600 hover:underline">Agenda</Link>
          </div>
          <ul className="divide-y divide-slate-100 text-sm">
            {todayVisits.map((v) => {
              const isToday = new Date(v.scheduled_at).getTime() < tomorrow.getTime();
              const time = new Date(v.scheduled_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
              return (
                <li key={v.id} className="flex flex-wrap items-center gap-3 py-2">
                  <span className="w-24 font-semibold tabular-nums">{isToday ? "Hoje" : "Amanhã"} {time}</span>
                  {v.leads && <Link href={`/leads/${v.leads.id}`} className="hover:underline">{v.leads.name}</Link>}
                  {v.properties && <span className="text-slate-500">{v.properties.code}</span>}
                  {v.confirmed_at ? (
                    <span className="ml-auto rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800">Confirmada</span>
                  ) : (
                    <WhatsAppSend
                      phone={v.leads?.phone ?? null}
                      leadId={v.leads?.id}
                      label="Pedir confirmação"
                      className="btn-ghost ml-auto px-2 py-1 text-xs"
                      text={`Oi, ${(v.leads?.name ?? "").split(" ")[0]}! Passando para confirmar nossa visita ${isToday ? "hoje" : "amanhã"} às ${time}${v.properties ? ` (imóvel ${v.properties.code})` : ""}. Pode me confirmar sua presença?`}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {newMatches.length > 0 && (
        <section className="card border-l-4 border-brand-600 p-4">
          <h2 className="mb-2 font-semibold text-brand-900">Imóveis novos que combinam com seus clientes</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {newMatches.map(({ p, n }) => (
              <li key={p.id} className="flex items-center gap-3 py-2">
                <Link href={`/imoveis/${p.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">
                  {p.code} · {p.title}
                </Link>
                <Link href={`/imoveis/${p.id}`} className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-800">
                  {n} cliente(s) compatível(is)
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(postSale.length > 0 || authAlerts.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {postSale.length > 0 && (
            <section className="card p-4">
              <h2 className="mb-2 font-semibold text-brand-900">Pós-venda: aniversários da semana</h2>
              <ul className="divide-y divide-slate-100 text-sm">
                {postSale.map((x) => (
                  <li key={x.key} className="flex items-center gap-3 py-2">
                    <div className="min-w-0 flex-1">
                      <Link href={`/leads/${x.lead.id}`} className="font-medium hover:underline">{x.lead.name}</Link>
                      <p className="text-xs text-slate-500">
                        {x.what} · {x.days === 0 ? "hoje" : x.days === 1 ? "amanhã" : `em ${x.days} dias`}
                      </p>
                    </div>
                    <WhatsAppSend phone={x.lead.phone} text={x.text} leadId={x.lead.id} label="Parabenizar" className="btn-ghost px-2 py-1 text-xs" />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {authAlerts.length > 0 && (
            <section className="card p-4">
              <div className="mb-2 flex items-center">
                <h2 className="font-semibold text-brand-900">Autorizações vencendo</h2>
                <Link href="/captacao" className="ml-auto text-sm text-brand-600 hover:underline">Captação</Link>
              </div>
              <ul className="divide-y divide-slate-100 text-sm">
                {authAlerts.map(({ p, a }) => (
                  <li key={p.id} className="flex items-center gap-3 py-2">
                    <div className="min-w-0 flex-1">
                      <Link href={`/imoveis/${p.id}`} className="font-medium hover:underline">{p.code} · {p.title}</Link>
                      <p className={`text-xs ${a.tone === "bad" ? "text-red-700" : "text-amber-700"}`}>{a.label}</p>
                    </div>
                    <WhatsAppSend
                      phone={p.owner_phone}
                      label="Renovar"
                      className="btn-ghost px-2 py-1 text-xs"
                      text={fillTemplate(
                        tplBody("Renovar exclusividade", "Olá, {nome}! A autorização do seu imóvel{sobre_imovel} está perto de vencer. Podemos renovar?"),
                        { nome: p.owner_name, imovel: p.code },
                      )}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {answers && answers.length > 0 && (
        <section className="card border-l-4 border-accent-500 p-4">
          <div className="mb-3 flex items-center">
            <h2 className="font-semibold text-brand-900">Respostas novas dos proprietários</h2>
            <form action={markConfirmationsSeen} className="ml-auto">
              {answers.map((a) => (
                <input key={a.id} type="hidden" name="id" value={a.id} />
              ))}
              <button className="text-sm text-brand-600 hover:underline">Marcar como vistas</button>
            </form>
          </div>
          <ul className="divide-y divide-slate-100 text-sm">
            {answers.map((a) => (
              <li key={a.id} className="py-2">
                {a.properties && (
                  <Link href={`/imoveis/${a.properties.id}`} className="font-medium hover:underline">
                    {a.properties.code} · {a.properties.title}
                  </Link>
                )}
                <p className={a.answer === "disponivel" ? "text-green-700" : "text-amber-800"}>
                  {CONFIRMATION_LABELS[a.answer]}
                  {a.new_sale_price != null && ` · nova venda ${brl(a.new_sale_price)}`}
                  {a.new_rent_price != null && ` · novo aluguel ${brl(a.new_rent_price)}`}
                </p>
                {a.note && <p className="text-slate-600">“{a.note}”</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-4">
          <div className="mb-3 flex items-center">
            <h2 className="font-semibold text-brand-900">Tarefas de hoje</h2>
            <Link href="/tarefas" className="ml-auto text-sm text-brand-600 hover:underline">Ver todas</Link>
          </div>
          {tasks?.length ? (
            <ul className="divide-y divide-slate-100 text-sm">
              {tasks.map((t) => {
                const late = t.due_at && new Date(t.due_at).getTime() < now;
                return (
                  <li key={t.id} className="flex gap-3 py-2">
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${late ? "bg-red-500" : "bg-accent-500"}`} />
                    <div>
                      <p><span className="font-medium">{ACTIVITY_LABELS[t.type]}:</span> {t.content}</p>
                      <p className="text-xs text-slate-500">
                        {t.leads && <Link href={`/leads/${t.leads.id}`} className="hover:underline">{t.leads.name}</Link>}
                        {t.due_at && (
                          <span className={late ? "text-red-600" : ""}>
                            {" · "}
                            {late ? "atrasada · " : ""}
                            {new Date(t.due_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" })}
                          </span>
                        )}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">Nada para hoje. 🎉</p>
          )}
        </section>

        <section className="card p-4">
          <h2 className="mb-3 font-semibold text-brand-900">Follow-up: leads sem contato</h2>
          {stale.length ? (
            <ul className="divide-y divide-slate-100 text-sm">
              {stale.map((l) => (
                <li key={l.id} className="flex items-center gap-3 py-2">
                  <div className="min-w-0 flex-1">
                    <Link href={`/leads/${l.id}`} className="font-medium hover:underline">{l.name}</Link>
                    <p className="truncate text-xs text-slate-500">
                      {stageById.get(l.stage_id)?.name}
                      {l.budget != null && ` · ${brl(l.budget)}`}
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">{l.idle} dias</span>
                  <WhatsAppSend phone={l.phone} text={followupText(l)} leadId={l.id} label="Chamar" className="btn-ghost px-2 py-1 text-xs" />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">Todos os leads estão em dia.</p>
          )}
        </section>
      </div>

      <section className="card p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="font-semibold text-brand-900">Imóveis para confirmar com o proprietário</h2>
          <span className="text-xs text-slate-500">
            sem confirmação há {CONFIRM_EVERY_DAYS}+ dias{waiting > 0 && ` · ${waiting} aguardando resposta`}
          </span>
        </div>
        {toConfirm.length ? (
          <ul className="divide-y divide-slate-100 text-sm">
            {toConfirm.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <Link href={`/imoveis/${p.id}`} className="font-medium hover:underline">
                    {p.code} · {p.title}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {p.owner_name ?? "Proprietário sem nome"} ·{" "}
                    {p.confirmed_at ? `confirmado há ${daysAgo(p.confirmed_at, now)} dias` : "nunca confirmado"}
                  </p>
                </div>
                <ConfirmButton
                  propertyId={p.id}
                  className="btn-ghost px-2 py-1 text-xs"
                  label="Enviar no WhatsApp"
                  href={
                    p.owner_phone
                      ? confirmationWhatsapp({
                          ownerPhone: p.owner_phone,
                          ownerName: p.owner_name,
                          title: p.title,
                          code: p.code,
                          token: p.confirm_token,
                          siteUrl,
                          firstTime: !p.confirmed_at,
                        })
                      : null
                  }
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">Todos os imóveis ativos estão confirmados.</p>
        )}
      </section>

      <section className="card p-4">
        <h2 className="mb-4 font-semibold text-brand-900">Seus funis</h2>
        {funnels?.length ? (
          <div className="space-y-5">
            {funnels.map((f) => {
              const fs = (stages ?? []).filter((s) => s.funnel_id === f.id);
              const fl = (leads ?? []).filter((l) => l.funnel_id === f.id);
              const max = Math.max(1, ...fs.map((s) => fl.filter((l) => l.stage_id === s.id).length));
              return (
                <div key={f.id}>
                  <div className="mb-2 flex items-center">
                    <Link href={`/funis/${f.id}`} className="font-medium text-brand-800 hover:underline">{f.name}</Link>
                    <span className="ml-2 text-xs text-slate-500">{fl.length} leads</span>
                  </div>
                  <div className="space-y-1.5">
                    {fs.map((s) => {
                      const n = fl.filter((l) => l.stage_id === s.id).length;
                      return (
                        <div key={s.id} className="flex items-center gap-2 text-xs">
                          <span className="w-40 shrink-0 truncate text-slate-600">{s.name}</span>
                          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full" style={{ width: `${(n / max) * 100}%`, background: s.color }} />
                          </div>
                          <span className="w-6 text-right tabular-nums text-slate-700">{n}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <Link className="btn" href="/configuracoes/funis">Criar o primeiro funil</Link>
        )}
      </section>
    </div>
  );
}

function GoalBar({ label, value, target, money = false }: { label: string; value: number; target: number | null; money?: boolean }) {
  const pct = target ? Math.min(100, Math.round((value / target) * 100)) : null;
  const show = (n: number) => (money ? brl(n) : String(n));
  return (
    <div>
      <p className="text-sm text-slate-600">{label}</p>
      <p className="text-2xl font-semibold text-brand-800">
        {show(value)}
        {target ? <span className="text-sm font-normal text-slate-500"> de {show(target)}</span> : null}
      </p>
      {pct != null ? (
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-accent-500" style={{ width: `${pct}%` }} />
        </div>
      ) : (
        <Link href="/negocios" className="text-xs text-brand-600 hover:underline">Definir meta</Link>
      )}
    </div>
  );
}
