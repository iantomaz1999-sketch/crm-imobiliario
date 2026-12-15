import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { addActivity, deleteLead, toggleActivity, updateLead } from "@/app/actions/leads";
import { createDeal, scheduleVisit, updateVisit } from "@/app/actions/crm";
import MessagePicker from "@/components/message-picker";
import WhatsappReply from "@/components/whatsapp-reply";
import { whatsappConfigured, WINDOW_MS } from "@/lib/whatsapp";
import WhatsAppSend from "@/components/whatsapp-send";
import { brl } from "@/lib/format";
import { matchReasons } from "@/lib/match";
import { fillTemplate } from "@/lib/templates";
import { isCaptacao } from "@/lib/captacao";
import {
  ACTIVITY_LABELS,
  DEAL_STATUS_LABELS,
  LEAD_SOURCES,
  PROPERTY_TYPE_GROUPS,
  VISIT_INTEREST_LABELS,
  VISIT_STATUS_LABELS,
  type Deal,
  type MessageTemplate,
  type Visit,
  type Activity,
  type Funnel,
  type Lead,
  type Profile,
  type Property,
  type Stage,
} from "@/lib/types";

type WaMessage = { id: string; direction: "in" | "out"; body: string | null; status: string | null; read: boolean; created_at: string };

const STATUS_LABELS: Record<string, string> = { sent: "enviada", delivered: "entregue", read: "lida", failed: "falhou" };

function nowMs() {
  return Date.now();
}

function fmt(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  });
}

export default async function LeadPage({ params }: PageProps<"/leads/[id]">) {
  const { id } = await params;
  const { supabase } = await requireUser();

  const { data: lead } = await supabase.from("leads").select("*").eq("id", id).maybeSingle<Lead>();
  if (!lead) notFound();

  const [
    { data: funnels },
    { data: stages },
    { data: profiles },
    { data: activities },
    { data: properties },
    { data: templates },
    { data: visits },
    { data: deals },
    { data: candidates },
    { data: waMessages },
  ] = await Promise.all([
      supabase.from("funnels").select("*").eq("archived", false).order("position").returns<Funnel[]>(),
      supabase.from("stages").select("*").order("position").returns<Stage[]>(),
      supabase.from("profiles").select("id, full_name").returns<Profile[]>(),
      supabase
        .from("activities")
        .select("*")
        .eq("lead_id", id)
        .order("created_at", { ascending: false })
        .returns<Activity[]>(),
      supabase
        .from("properties")
        .select("id, code, title, status")
        .in("status", ["ativo", "reservado", "rascunho"])
        .order("updated_at", { ascending: false })
        .limit(500)
        .returns<Pick<Property, "id" | "code" | "title" | "status">[]>(),
      supabase.from("message_templates").select("*").order("position").returns<MessageTemplate[]>(),
      supabase.from("visits").select("*").eq("lead_id", id).order("scheduled_at", { ascending: false }).returns<Visit[]>(),
      supabase.from("deals").select("*").eq("lead_id", id).order("created_at", { ascending: false }).returns<Deal[]>(),
      supabase
        .from("properties")
        .select("id, code, slug, title, purpose, type, sale_price, rent_price, bedrooms, parking, neighborhood, city")
        .eq("status", "ativo")
        .limit(1000)
        .returns<MatchCandidate[]>(),
      supabase
        .from("whatsapp_messages")
        .select("id, direction, body, status, read, created_at")
        .eq("lead_id", id)
        .order("created_at", { ascending: true })
        .limit(200)
        .returns<WaMessage[]>(),
    ]);
  if (waMessages?.some((m) => m.direction === "in" && !m.read)) {
    await supabase.from("whatsapp_messages").update({ read: true }).eq("lead_id", id).eq("direction", "in").eq("read", false);
  }
  const lastIn = [...(waMessages ?? [])].reverse().find((m) => m.direction === "in");
  const windowOpen = !!lastIn && nowMs() - new Date(lastIn.created_at).getTime() < WINDOW_MS;
  const linked =
    lead.property_id && !properties?.some((p) => p.id === lead.property_id)
      ? (
          await supabase
            .from("properties")
            .select("id, code, title, status")
            .eq("id", lead.property_id)
            .maybeSingle<Pick<Property, "id" | "code" | "title" | "status">>()
        ).data
      : null;
  const propertyOptions = [...(linked ? [linked] : []), ...(properties ?? [])];

  const funnel = funnels?.find((f) => f.id === lead.funnel_id);
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const interestProperty = candidates?.find((c) => c.id === lead.property_id) ?? null;
  const vars = {
    nome: lead.name,
    imovel: interestProperty ? `${interestProperty.title} (${interestProperty.code})` : null,
    link: interestProperty ? `${site}/imovel/${interestProperty.slug}` : null,
    data: (() => {
      const next = visits?.find((v) => v.status === "agendada");
      return next ? fmt(next.scheduled_at) : null;
    })(),
  };
  const messageOptions = (templates ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    text: fillTemplate(t.body, vars),
    suggested: t.stage_id === lead.stage_id,
  }));
  messageOptions.sort((a, b) => Number(b.suggested) - Number(a.suggested));
  const matches = (candidates ?? [])
    .map((c) => ({ c, reasons: matchReasons(c, lead) }))
    .filter((m) => m.reasons && m.c.id !== lead.property_id)
    .slice(0, 8);
  const propertyTitle = (pid: string | null) => propertyOptions.find((p) => p.id === pid)?.title ?? "Imóvel";
  const segment = funnel?.segment === "locacao" ? "locacao" : "venda";

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 p-4 lg:grid-cols-[1fr_1fr]">
      <div className="lg:col-span-2">
        <Link href={`/funis/${lead.funnel_id}`} className="text-sm text-slate-500 hover:underline">
          ← {funnel?.name ?? "Voltar"}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold">{lead.name}</h1>
          {isCaptacao(funnel) && (
            <Link href={`/imoveis/novo?proprietario=${lead.id}`} className="btn-ghost ml-auto">
              + Cadastrar imóvel deste proprietário
            </Link>
          )}
        </div>
      </div>

      <form action={updateLead} className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold">Dados do lead</h2>
        <input type="hidden" name="id" value={lead.id} />
        <div>
          <label className="label">Nome</label>
          <input className="input" name="name" defaultValue={lead.name} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Telefone</label>
            <input className="input" name="phone" defaultValue={lead.phone ?? ""} />
          </div>
          <div>
            <label className="label">E-mail</label>
            <input className="input" name="email" defaultValue={lead.email ?? ""} />
          </div>
        </div>
        <div>
          <label className="label">Data de nascimento (para o lembrete de aniversário)</label>
          <input className="input" name="birth_date" type="date" defaultValue={lead.birth_date ?? ""} />
        </div>
        <div>
          <label className="label">O que procura</label>
          <input className="input" name="interest" defaultValue={lead.interest ?? ""} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Orçamento (R$)</label>
            <input className="input" name="budget" defaultValue={lead.budget ?? ""} />
          </div>
          <div>
            <label className="label">Origem</label>
            <select className="input" name="source" defaultValue={lead.source ?? ""}>
              <option value="">—</option>
              {LEAD_SOURCES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
        <fieldset className="space-y-3 rounded-lg bg-slate-50 p-3">
          <legend className="px-1 text-sm font-medium">O que procura (para achar imóveis compatíveis)</legend>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Para</label>
              <select className="input" name="want_purpose" defaultValue={lead.want_purpose ?? ""}>
                <option value="">Tanto faz</option>
                <option value="venda">Comprar</option>
                <option value="locacao">Alugar</option>
              </select>
            </div>
            <div>
              <label className="label">Cidade</label>
              <input className="input" name="want_city" defaultValue={lead.want_city ?? ""} placeholder="São José do Rio Preto" />
            </div>
            <div>
              <label className="label">Preço mínimo (R$)</label>
              <input className="input" name="want_min_price" inputMode="decimal" defaultValue={lead.want_min_price ?? ""} />
            </div>
            <div>
              <label className="label">Quartos (mín.)</label>
              <input className="input" name="want_min_bedrooms" type="number" min={0} defaultValue={lead.want_min_bedrooms ?? ""} />
            </div>
            <div>
              <label className="label">Vagas (mín.)</label>
              <input className="input" name="want_min_parking" type="number" min={0} defaultValue={lead.want_min_parking ?? ""} />
            </div>
          </div>
          <div>
            <label className="label">Bairros (separe por vírgula)</label>
            <input className="input" name="want_neighborhoods" defaultValue={lead.want_neighborhoods.join(", ")} />
          </div>
          <details>
            <summary className="cursor-pointer text-sm">
              Tipos de imóvel {lead.want_types.length ? `(${lead.want_types.length})` : "(qualquer)"}
            </summary>
            <div className="grid grid-cols-2 gap-1 pt-2 text-sm">
              {PROPERTY_TYPE_GROUPS.flatMap((g) => g.types).map(([k, label]) => (
                <label key={k} className="flex items-center gap-2">
                  <input type="checkbox" name="want_types" value={k} defaultChecked={lead.want_types.includes(k)} />
                  {label}
                </label>
              ))}
            </div>
          </details>
          <p className="text-xs text-slate-500">O orçamento acima vale como preço máximo.</p>
        </fieldset>
        <div>
          <label className="label">Funil e etapa</label>
          <select className="input" name="stage_id" defaultValue={lead.stage_id}>
            {funnels?.map((f) => (
              <optgroup key={f.id} label={f.name}>
                {stages
                  ?.filter((s) => s.funnel_id === f.id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <p className="mt-1 text-xs text-slate-500">
            Dá para mudar o lead de funil escolhendo uma etapa de outro funil.
          </p>
        </div>
        <div>
          <label className="label">Imóvel de interesse</label>
          <select className="input" name="property_id" defaultValue={lead.property_id ?? ""}>
            <option value="">—</option>
            {propertyOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.title}
              </option>
            ))}
          </select>
          {lead.property_id && (
            <Link href={`/imoveis/${lead.property_id}`} className="mt-1 inline-block text-xs text-blue-700 underline">
              Abrir imóvel
            </Link>
          )}
        </div>
        <div>
          <label className="label">Responsável</label>
          <select className="input" name="assigned_to" defaultValue={lead.assigned_to ?? ""}>
            <option value="">—</option>
            {profiles?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Observações</label>
          <textarea className="input" name="notes" rows={4} defaultValue={lead.notes ?? ""} />
        </div>
        {lead.loft_id && <p className="text-xs text-slate-500">ID na Loft: {lead.loft_id}</p>}
        <div className="flex gap-2">
          <button className="btn">Salvar</button>
        </div>
      </form>

      <div className="space-y-4">
        {waMessages && waMessages.length > 0 && (
          <section className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="font-semibold">Conversa no WhatsApp</h2>
            <ul className="max-h-96 space-y-2 overflow-y-auto rounded-lg bg-[#efeae2] p-3 text-sm">
              {waMessages.map((m) => (
                <li key={m.id} className={`flex ${m.direction === "out" ? "justify-end" : ""}`}>
                  <div className={`max-w-[85%] rounded-lg px-3 py-1.5 shadow-sm ${m.direction === "out" ? "bg-[#d9fdd3]" : "bg-white"}`}>
                    <p className="whitespace-pre-wrap break-words">{m.body}</p>
                    <p className="text-right text-[10px] text-slate-500">
                      {fmt(m.created_at)}
                      {m.direction === "out" && m.status && ` · ${STATUS_LABELS[m.status] ?? m.status}`}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            {windowOpen && whatsappConfigured() ? (
              <WhatsappReply leadId={lead.id} />
            ) : (
              <p className="text-xs text-slate-500">
                {windowOpen
                  ? "Configure o WhatsApp em Integrações para responder por aqui."
                  : "Passaram 24 horas da última mensagem do cliente. Para escrever de novo, use as mensagens prontas abaixo (1 toque)."}
              </p>
            )}
          </section>
        )}
        <section className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="font-semibold">Mensagens prontas</h2>
          <MessagePicker phone={lead.phone} leadId={lead.id} options={messageOptions} />
          <p className="text-xs text-slate-500">
            O envio fica registrado no histórico. <Link href="/configuracoes/mensagens" className="underline">Editar modelos</Link>
          </p>
        </section>

        <section className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="font-semibold">Visitas</h2>
          <form action={scheduleVisit} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <input type="hidden" name="lead_id" value={lead.id} />
            <select className="input" name="property_id" defaultValue={lead.property_id ?? ""}>
              <option value="">Imóvel...</option>
              {propertyOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.title}
                </option>
              ))}
            </select>
            <input className="input" name="scheduled_at" type="datetime-local" required aria-label="Data e hora" />
            <button className="btn">Agendar</button>
          </form>
          <ul className="space-y-2 text-sm">
            {visits?.map((v) => (
              <li key={v.id} className="rounded-lg bg-slate-50 p-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{fmt(v.scheduled_at)}</span>
                  <span className="text-slate-600">{propertyTitle(v.property_id)}</span>
                  <span className="ml-auto rounded bg-white px-1.5 text-xs ring-1 ring-slate-200">
                    {VISIT_STATUS_LABELS[v.status]}
                  </span>
                </div>
                {v.interest && <p className="text-xs text-slate-600">{VISIT_INTEREST_LABELS[v.interest]}{v.feedback ? ` · ${v.feedback}` : ""}</p>}
                {v.status === "agendada" && (
                  <form action={updateVisit} className="mt-2 flex flex-wrap gap-2">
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
                    <input className="input flex-1" name="feedback" placeholder="Como foi? (opcional)" />
                    <button className="btn-ghost">Registrar</button>
                  </form>
                )}
              </li>
            ))}
            {!visits?.length && <li className="text-slate-500">Nenhuma visita ainda.</li>}
          </ul>
        </section>

        <section className="space-y-2 rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="font-semibold">Imóveis compatíveis ({matches.length})</h2>
          {matches.length === 0 && (
            <p className="text-sm text-slate-500">
              Preencha &quot;O que procura&quot; para o CRM sugerir imóveis ativos que combinam.
            </p>
          )}
          <ul className="space-y-2 text-sm">
            {matches.map(({ c, reasons }) => {
              const price = (lead.want_purpose ?? segment) === "locacao" ? c.rent_price : c.sale_price;
              const msg = `Oi, ${lead.name.split(" ")[0]}! Tenho um imóvel que combina com o que você procura: ${c.title}${price ? `, ${brl(price)}` : ""}. Veja as fotos: ${site}/imovel/${c.slug}`;
              return (
                <li key={c.id} className="flex items-center gap-2">
                  <Link href={`/imoveis/${c.id}`} className="min-w-0 flex-1 truncate hover:underline">
                    {c.code} · {c.title}
                    <span className="block text-xs text-slate-500">
                      {price ? brl(price) : "sem preço"} · combina em {reasons!.join(", ") || "finalidade"}
                    </span>
                  </Link>
                  <WhatsAppSend phone={lead.phone} text={msg} leadId={lead.id} label="Enviar" />
                </li>
              );
            })}
          </ul>
        </section>

        <section className="space-y-2 rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="font-semibold">Negócio</h2>
          {deals?.map((d) => (
            <Link key={d.id} href={`/negocios/${d.id}`} className="block rounded-lg bg-slate-50 p-2 text-sm hover:bg-slate-100">
              {d.kind === "locacao" ? "Locação" : "Venda"} · {DEAL_STATUS_LABELS[d.status]}
              {d.value ? ` · ${brl(d.value)}` : ""} →
            </Link>
          ))}
          <form action={createDeal}>
            <input type="hidden" name="lead_id" value={lead.id} />
            <input type="hidden" name="property_id" value={lead.property_id ?? ""} />
            <input type="hidden" name="kind" value={segment} />
            <button className="btn-ghost">+ Abrir negócio (documentos, proposta, contrato)</button>
          </form>
        </section>

        <form action={addActivity} className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="font-semibold">Registrar atividade</h2>
          <input type="hidden" name="lead_id" value={lead.id} />
          <div className="grid grid-cols-2 gap-3">
            <select className="input" name="type" defaultValue="nota">
              {(["nota", "ligacao", "whatsapp", "email", "visita", "tarefa"] as const).map((t) => (
                <option key={t} value={t}>
                  {ACTIVITY_LABELS[t]}
                </option>
              ))}
            </select>
            <input className="input" name="due_at" type="datetime-local" aria-label="Data (para tarefas e visitas)" />
          </div>
          <textarea className="input" name="content" rows={2} placeholder="O que aconteceu ou o que fazer" required />
          <button className="btn">Adicionar</button>
        </form>

        <div className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="mb-3 font-semibold">Histórico</h2>
          <ul className="space-y-3">
            {activities?.length === 0 && <li className="text-sm text-slate-500">Nada registrado ainda.</li>}
            {activities?.map((a) => (
              <li key={a.id} className="flex gap-3 text-sm">
                {a.type === "tarefa" ? (
                  <form action={toggleActivity}>
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="lead_id" value={lead.id} />
                    <input type="hidden" name="done" value={String(!a.done)} />
                    <button
                      aria-label={a.done ? "Reabrir tarefa" : "Concluir tarefa"}
                      className={`mt-0.5 h-4 w-4 rounded border ${a.done ? "border-green-600 bg-green-600" : "border-slate-400"}`}
                    />
                  </form>
                ) : (
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-slate-400" />
                )}
                <div className={a.done && a.type === "tarefa" ? "text-slate-400 line-through" : ""}>
                  <p>
                    <span className="font-medium">{ACTIVITY_LABELS[a.type]}:</span> {a.content}
                  </p>
                  <p className="text-xs text-slate-500">
                    {fmt(a.created_at)}
                    {a.due_at && ` · para ${fmt(a.due_at)}`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <form action={deleteLead}>
          <input type="hidden" name="id" value={lead.id} />
          <input type="hidden" name="funnel_id" value={lead.funnel_id} />
          <button className="text-sm text-red-600 hover:underline">Excluir lead</button>
        </form>
      </div>
    </div>
  );
}

type MatchCandidate = Pick<
  Property,
  | "id"
  | "code"
  | "slug"
  | "title"
  | "purpose"
  | "type"
  | "sale_price"
  | "rent_price"
  | "bedrooms"
  | "parking"
  | "neighborhood"
  | "city"
>;
