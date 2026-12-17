import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { metaAppSecret, metaLeadsConfigured, metaVerifyToken, pageSubscribed } from "@/lib/meta-leads";
import { activateMetaPage, importMetaLeads, saveMetaFormRoute, syncMetaForms } from "@/app/actions/meta-leads";
import type { Funnel, Stage } from "@/lib/types";

type FormRow = {
  form_id: string;
  name: string | null;
  funnel_id: string | null;
  stage_id: string | null;
  source_label: string | null;
  leads_count: number;
  last_lead_at: string | null;
};

export default async function SocialLeadsPage({ searchParams }: PageProps<"/configuracoes/leads-redes">) {
  const { supabase } = await requireUser();
  const sp = await searchParams;
  const ok = typeof sp.ok === "string" ? sp.ok : null;
  const erro = typeof sp.erro === "string" ? sp.erro : null;

  const [{ data: forms }, { data: funnels }, { data: stages }] = await Promise.all([
    supabase.from("meta_lead_forms").select("*").order("created_at").returns<FormRow[]>(),
    supabase.from("funnels").select("*").eq("archived", false).order("position").returns<Funnel[]>(),
    supabase.from("stages").select("*").eq("kind", "open").order("position").returns<Stage[]>(),
  ]);

  const configured = metaLeadsConfigured();
  const subscribed = configured ? await pageSubscribed().catch(() => null) : null;
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const verify = metaVerifyToken();
  const missing = [
    !process.env.META_PAGE_ID && "META_PAGE_ID",
    !process.env.META_ACCESS_TOKEN && "META_ACCESS_TOKEN",
    !metaAppSecret() && "META_APP_SECRET",
    !verify && "META_VERIFY_TOKEN",
  ].filter(Boolean) as string[];
  const defaultFunnel = funnels?.find((f) => f.segment === "venda") ?? funnels?.[0];

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <div>
        <Link href="/configuracoes/integracoes" className="text-xs text-slate-500 hover:underline">← Integrações</Link>
        <h1 className="text-lg font-semibold">Leads do Facebook e do Instagram</h1>
        <p className="text-sm text-slate-600">
          Quem preenche o formulário de um anúncio de cadastro (Lead Ads) no Facebook ou no Instagram entra sozinho no
          funil que você escolher, com a origem marcada e todas as respostas no histórico do lead.
        </p>
      </div>

      {ok && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{ok}</p>}
      {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{erro}</p>}

      <section className="space-y-3 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
        <h2 className="font-semibold">Situação</h2>
        <ul className="space-y-1">
          <li className={missing.length ? "text-amber-800" : "text-green-700"}>
            {missing.length ? `Faltam variáveis na Vercel: ${missing.join(", ")}.` : "Variáveis cadastradas."}
          </li>
          {configured && (
            <li className={subscribed ? "text-green-700" : "text-amber-800"}>
              {subscribed === null
                ? "Não deu para consultar a página na Meta. Confira o token e o ID da página."
                : subscribed
                  ? "Página ligada ao CRM: a Meta avisa a cada lead novo."
                  : "A página ainda não está ligada ao CRM."}
            </li>
          )}
        </ul>
        {configured && (
          <div className="flex flex-wrap gap-2">
            {!subscribed && (
              <form action={activateMetaPage}>
                <button className="btn">Ligar a página ao CRM</button>
              </form>
            )}
            <form action={syncMetaForms}>
              <button className="btn-ghost">Buscar formulários</button>
            </form>
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
        <h2 className="font-semibold">Para qual funil vai cada formulário</h2>
        <p className="text-slate-600">
          Formulário sem funil escolhido vai para {defaultFunnel ? <strong>{defaultFunnel.name}</strong> : "o primeiro funil"}{" "}
          (ou para o funil de locação, se o lead indicar um imóvel para alugar). Formulário novo aparece aqui sozinho no primeiro
          lead. A origem fica &quot;Facebook (anúncio)&quot; ou &quot;Instagram (anúncio)&quot;, a não ser que você dê outro nome.
        </p>
        {!forms?.length ? (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-slate-600">
            Nenhum formulário ainda. {configured ? "Clique em Buscar formulários." : "Termine a configuração abaixo."}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {forms.map((f) => (
              <li key={f.form_id} className="py-3">
                <form action={saveMetaFormRoute} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                  <input type="hidden" name="form_id" value={f.form_id} />
                  <div className="sm:col-span-3">
                    <p className="font-medium">{f.name ?? `Formulário ${f.form_id}`}</p>
                    <p className="text-xs text-slate-500">
                      {f.leads_count} lead(s) recebidos
                      {f.last_lead_at && ` · último em ${new Date(f.last_lead_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`}
                    </p>
                  </div>
                  <div>
                    <label className="label">Funil e etapa</label>
                    <select
                      className="input"
                      name="stage"
                      defaultValue={f.funnel_id ? `${f.funnel_id}:${f.stage_id ?? ""}` : ""}
                    >
                      <option value="">Padrão ({defaultFunnel?.name ?? "primeiro funil"})</option>
                      {funnels?.map((fn) => (
                        <optgroup key={fn.id} label={fn.name}>
                          <option value={`${fn.id}:`}>{fn.name}: primeira etapa</option>
                          {stages
                            ?.filter((s) => s.funnel_id === fn.id)
                            .map((s) => (
                              <option key={s.id} value={`${fn.id}:${s.id}`}>
                                {fn.name}: {s.name}
                              </option>
                            ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label">Origem (opcional)</label>
                    <input
                      className="input"
                      name="source_label"
                      defaultValue={f.source_label ?? ""}
                      placeholder="Ex.: Instagram - Lançamento X"
                    />
                  </div>
                  <button className="btn">Salvar</button>
                </form>
              </li>
            ))}
          </ul>
        )}
        {configured && !!forms?.length && (
          <form action={importMetaLeads} className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
            <div>
              <label className="label">Buscar leads que ficaram para trás</label>
              <select className="input" name="days" defaultValue="7">
                <option value="1">Último dia</option>
                <option value="7">Últimos 7 dias</option>
                <option value="30">Últimos 30 dias</option>
                <option value="90">Últimos 90 dias</option>
              </select>
            </div>
            <button className="btn-ghost">Buscar agora</button>
            <p className="w-full text-xs text-slate-500">
              Útil para trazer leads de antes da integração. Quem já está no CRM não é duplicado.
            </p>
          </form>
        )}
      </section>

      <section className="space-y-3 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
        <h2 className="font-semibold">Como configurar na Meta (uma vez só)</h2>
        <dl className="space-y-1">
          <dt className="text-xs text-slate-500">URL de callback</dt>
          <dd className="break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs">{`${base}/api/leads/meta`}</dd>
          <dt className="text-xs text-slate-500">Token de verificação</dt>
          <dd className="break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs">
            {verify || "falta a variável META_VERIFY_TOKEN"}
          </dd>
        </dl>
        <ol className="list-decimal space-y-2 pl-5 text-slate-700">
          <li>
            Use o mesmo app do WhatsApp em{" "}
            <a className="text-blue-700 underline" href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer">
              developers.facebook.com/apps
            </a>{" "}
            (ou crie um app do tipo <strong>Empresa</strong>). Em <strong>Adicionar produto</strong>, inclua{" "}
            <strong>Webhooks</strong> e <strong>API de Marketing</strong>.
          </li>
          <li>
            Em <strong>Webhooks</strong>, escolha o objeto <strong>Page</strong> (Página), clique em{" "}
            <strong>Assinar este objeto</strong>, cole a URL de callback e o token de verificação acima e depois assine o campo{" "}
            <strong>leadgen</strong>.
          </li>
          <li>
            No{" "}
            <a className="text-blue-700 underline" href="https://business.facebook.com/settings" target="_blank" rel="noreferrer">
              Configurações do negócio
            </a>
            , em <strong>Usuários &gt; Usuários do sistema</strong>, use o usuário administrador do WhatsApp (ou crie um). Em{" "}
            <strong>Atribuir ativos</strong>, dê controle total da sua <strong>Página</strong>, da <strong>conta de anúncios</strong>{" "}
            e do <strong>app</strong>.
          </li>
          <li>
            Ainda no usuário do sistema, clique em <strong>Gerar token</strong>, escolha o app, validade{" "}
            <strong>Nunca</strong> e marque: leads_retrieval, pages_manage_metadata, pages_show_list, pages_read_engagement,
            pages_manage_ads e ads_management. Se quiser, marque também as do WhatsApp e use o mesmo token nos dois.
          </li>
          <li>
            Em <strong>Integrações &gt; Acesso a leads</strong> (Leads Access) das Configurações do negócio, escolha a página e
            confira se o app do CRM e o usuário do sistema têm acesso. Sem isso a Meta esconde as respostas.
          </li>
          <li>
            O ID da página fica na própria página do Facebook, em <strong>Sobre &gt; Transparência da página</strong>, ou em
            Configurações do negócio &gt; Contas &gt; Páginas.
          </li>
          <li>
            Na Vercel, cadastre META_PAGE_ID e META_ACCESS_TOKEN (e META_APP_SECRET e META_VERIFY_TOKEN se for um app diferente do
            WhatsApp) e faça um novo deploy.
          </li>
          <li>
            Volte nesta tela, clique em <strong>Ligar a página ao CRM</strong> e depois em <strong>Buscar formulários</strong> para
            escolher o funil de cada um.
          </li>
          <li>
            Para testar, use a{" "}
            <a
              className="text-blue-700 underline"
              href="https://developers.facebook.com/tools/lead-ads-testing"
              target="_blank"
              rel="noreferrer"
            >
              Ferramenta de teste de anúncios de cadastro
            </a>
            : escolha a página e o formulário e clique em <strong>Criar lead</strong>. Ele deve aparecer no funil em segundos.
          </li>
        </ol>
        <p className="text-xs text-slate-500">
          Dica: para ligar o lead ao imóvel, crie no formulário uma pergunta personalizada chamada &quot;Código do imóvel&quot;
          ou, mais simples, coloque o código entre colchetes no nome do anúncio, como
          &quot;Casa Jardim [IM0123]&quot;. Os anúncios do Instagram usam os mesmos formulários da página, então entram pelo mesmo
          caminho.
        </p>
      </section>
    </div>
  );
}
