import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { brl } from "@/lib/format";
import ConfirmButton from "@/components/confirm-button";
import { markConfirmationsSeen } from "@/app/actions/confirmation";
import { confirmationWhatsapp } from "@/lib/confirmation-message";
import {
  ACTIVITY_LABELS,
  CONFIRM_EVERY_DAYS,
  CONFIRMATION_LABELS,
  type Activity,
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
  ] = await Promise.all([
      supabase.from("funnels").select("*").eq("archived", false).order("position").returns<Funnel[]>(),
      supabase.from("stages").select("*").order("position").returns<Stage[]>(),
      supabase.from("leads").select("id, name, funnel_id, stage_id, updated_at, created_at, budget, phone").returns<Lead[]>(),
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
    ]);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";

  const now = tomorrow.getTime() - 86_400_000; // início de hoje, estável por requisição
  const stageById = new Map((stages ?? []).map((s) => [s.id, s]));
  const open = (leads ?? []).filter((l) => stageById.get(l.stage_id)?.kind === "open");
  const stale = open
    .map((l) => ({ ...l, idle: daysAgo(l.updated_at, now) }))
    .filter((l) => l.idle >= 3)
    .sort((a, b) => b.idle - a.idle)
    .slice(0, 8);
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

  const stats = [
    { label: "Leads em andamento", value: open.length, href: null },
    { label: "Novos nos últimos 7 dias", value: newThisWeek, href: null },
    { label: "Negócios fechados (30 dias)", value: wonThisMonth, href: null },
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
          <h2 className="mb-3 font-semibold text-brand-900">Leads parados há 3 dias ou mais</h2>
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
