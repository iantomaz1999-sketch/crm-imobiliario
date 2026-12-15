import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import WhatsAppSend from "@/components/whatsapp-send";
import { authorizationState, isCaptacao } from "@/lib/captacao";
import { fillTemplate } from "@/lib/templates";
import { brl } from "@/lib/format";
import type { Funnel, Lead, MessageTemplate, Property, Stage } from "@/lib/types";

type Row = Pick<
  Property,
  "id" | "code" | "title" | "status" | "owner_name" | "owner_phone" | "exclusive" | "authorization_until" | "sale_price" | "rent_price"
>;

const TONE = {
  ok: "bg-green-100 text-green-800",
  warn: "bg-amber-100 text-amber-800",
  bad: "bg-red-100 text-red-800",
  none: "bg-slate-100 text-slate-600",
};

function todaySP() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

export default async function CaptacaoPage({ searchParams }: PageProps<"/captacao">) {
  const { supabase } = await requireUser();
  const sp = await searchParams;
  const filter = typeof sp.filtro === "string" ? sp.filtro : "todos";
  const [{ data: funnels }, { data: stages }, { data: leads }, { data: props }, { data: tpl }] = await Promise.all([
    supabase.from("funnels").select("*").eq("archived", false).order("position").returns<Funnel[]>(),
    supabase.from("stages").select("*").order("position").returns<Stage[]>(),
    supabase.from("leads").select("id, funnel_id, stage_id").returns<Pick<Lead, "id" | "funnel_id" | "stage_id">[]>(),
    supabase
      .from("properties")
      .select("id, code, title, status, owner_name, owner_phone, exclusive, authorization_until, sale_price, rent_price")
      .in("status", ["rascunho", "ativo", "reservado"])
      .order("authorization_until", { ascending: true, nullsFirst: false })
      .returns<Row[]>(),
    supabase.from("message_templates").select("*").eq("name", "Renovar exclusividade").maybeSingle<MessageTemplate>(),
  ]);

  const today = todaySP();
  const rows = (props ?? []).map((p) => ({ p, a: authorizationState(p.authorization_until, today) }));
  const counts = {
    exclusivos: rows.filter((r) => r.p.exclusive && r.a.tone !== "bad").length,
    vencendo: rows.filter((r) => r.a.tone === "warn").length,
    vencidas: rows.filter((r) => r.a.tone === "bad").length,
    sem: rows.filter((r) => r.a.tone === "none").length,
  };
  const shown = rows.filter((r) =>
    filter === "exclusivos" ? r.p.exclusive : filter === "atencao" ? r.a.tone === "warn" || r.a.tone === "bad" : filter === "sem" ? r.a.tone === "none" : true,
  );
  const captFunnels = (funnels ?? []).filter(isCaptacao);
  const renewText = (p: Row) =>
    fillTemplate(
      tpl?.body ??
        "Olá, {nome}! A autorização de venda do seu imóvel{sobre_imovel} está perto de vencer. Podemos renovar para eu continuar divulgando?",
      { nome: p.owner_name, imovel: p.code },
    );

  const tabs = [
    { key: "todos", label: `Todos (${rows.length})` },
    { key: "exclusivos", label: `Exclusivos (${counts.exclusivos})` },
    { key: "atencao", label: `Vencendo ou vencidas (${counts.vencendo + counts.vencidas})` },
    { key: "sem", label: `Sem autorização (${counts.sem})` },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold">Captação de proprietários</h1>
        <Link href="/imoveis/novo" className="btn ml-auto">+ Cadastrar imóvel</Link>
      </div>

      <section className="grid gap-3 sm:grid-cols-2">
        {captFunnels.length ? (
          captFunnels.map((f) => {
            const fs = (stages ?? []).filter((s) => s.funnel_id === f.id);
            const fl = (leads ?? []).filter((l) => l.funnel_id === f.id);
            return (
              <Link key={f.id} href={`/funis/${f.id}`} className="card block p-4 hover:ring-brand-300">
                <p className="font-medium text-brand-800">Funil: {f.name}</p>
                <ul className="mt-2 space-y-0.5 text-sm">
                  {fs.map((s) => (
                    <li key={s.id} className="flex">
                      <span className="text-slate-600">{s.name}</span>
                      <span className="ml-auto tabular-nums">{fl.filter((l) => l.stage_id === s.id).length}</span>
                    </li>
                  ))}
                </ul>
              </Link>
            );
          })
        ) : (
          <p className="card p-4 text-sm text-slate-600">
            Crie um funil com &quot;Captação&quot; no nome em <Link href="/configuracoes/funis" className="underline">Configurar funis</Link>.
          </p>
        )}
        <div className="card grid grid-cols-2 gap-2 p-4 text-sm">
          <p><span className="block text-2xl font-semibold text-brand-800">{counts.exclusivos}</span>com exclusividade</p>
          <p><span className="block text-2xl font-semibold text-amber-700">{counts.vencendo}</span>vencem em 30 dias</p>
          <p><span className="block text-2xl font-semibold text-red-700">{counts.vencidas}</span>autorizações vencidas</p>
          <p><span className="block text-2xl font-semibold text-slate-600">{counts.sem}</span>sem autorização</p>
        </div>
      </section>

      <section className="space-y-2">
        <nav className="flex flex-wrap gap-1 text-sm">
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={`/captacao?filtro=${t.key}`}
              className={`rounded-lg px-3 py-1 ${t.key === filter ? "bg-brand-800 text-white" : "bg-white ring-1 ring-slate-200"}`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <ul className="divide-y divide-slate-100 rounded-xl bg-white text-sm ring-1 ring-slate-200">
          {shown.length === 0 && <li className="p-3 text-slate-500">Nenhum imóvel aqui.</li>}
          {shown.map(({ p, a }) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <div className="min-w-0 flex-1">
                <Link href={`/imoveis/${p.id}`} className="font-medium hover:underline">{p.code} · {p.title}</Link>
                <p className="text-xs text-slate-500">
                  {p.owner_name ?? "Proprietário sem nome"}
                  {(p.sale_price ?? p.rent_price) != null && ` · ${brl(p.sale_price ?? p.rent_price)}`}
                  {p.status === "rascunho" && " · rascunho"}
                </p>
              </div>
              {p.exclusive && <span className="rounded-full bg-brand-800 px-2 py-0.5 text-xs text-white">Exclusivo</span>}
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${TONE[a.tone]}`}>{a.label}</span>
              {(a.tone === "warn" || a.tone === "bad") && (
                <WhatsAppSend phone={p.owner_phone} text={renewText(p)} label="Renovar" className="btn-ghost px-2 py-1 text-xs" />
              )}
              <Link href={`/imoveis/${p.id}`} className="text-xs text-brand-600 hover:underline">Editar</Link>
            </li>
          ))}
        </ul>
        <p className="text-xs text-slate-500">
          A exclusividade e a data da autorização ficam na ficha do imóvel, na parte do proprietário.
        </p>
      </section>
    </div>
  );
}
