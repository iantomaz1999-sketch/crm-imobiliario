import { requireUser } from "@/lib/supabase/server";
import { brand } from "@/lib/brand";
import { portalIssues } from "@/lib/portals";
import { FEED_LABELS, FEED_PATHS, PORTAL_GUIDES } from "@/lib/portal-feeds";
import { whatsappConfigured } from "@/lib/whatsapp";
import { metaLeadsConfigured } from "@/lib/meta-leads";
import Link from "next/link";
import type { Property } from "@/lib/types";

export default async function IntegrationsPage() {
  const { supabase } = await requireUser();
  const { count } = await supabase
    .from("properties")
    .select("id", { count: "exact", head: true })
    .in("status", ["ativo", "reservado"])
    .eq("publish_meta", true);
  const { data: actives } = await supabase
    .from("properties")
    .select("*")
    .eq("status", "ativo")
    .eq("publish_portals", true)
    .returns<Property[]>();
  const ready = (actives ?? []).filter((p) => portalIssues(p).length === 0).length;
  const pending = (actives?.length ?? 0) - ready;
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const feed = `${base}/feed/meta.xml`;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <h1 className="text-lg font-semibold">Integrações</h1>

      <section className="space-y-3 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
        <h2 className="font-semibold">Catálogo de imóveis da Meta (Facebook e Instagram)</h2>
        <p className="text-slate-600">
          Este link lista automaticamente seus imóveis ativos ({count ?? 0} hoje) no formato que a Meta exige. Cadastre-o
          uma vez e a Meta atualiza o catálogo sozinha todo dia.
        </p>
        <p className="break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs">{feed}</p>
        <ol className="list-decimal space-y-1 pl-5 text-slate-700">
          <li>
            Abra o{" "}
            <a className="text-blue-700 underline" href="https://business.facebook.com/commerce" target="_blank" rel="noreferrer">
              Gerenciador de Comércio
            </a>{" "}
            e crie um catálogo do tipo <strong>Imóveis</strong> (Home listings).
          </li>
          <li>Em <strong>Fontes de dados</strong>, escolha <strong>Feed de dados &gt; Feed programado</strong>.</li>
          <li>Cole o link acima e escolha atualização <strong>diária</strong>.</li>
          <li>Com o catálogo pronto, crie campanhas de <strong>Anúncios de catálogo Advantage+</strong> no Gerenciador de Anúncios.</li>
        </ol>
      </section>

      <section className="space-y-3 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
        <h2 className="font-semibold">ZAP Imóveis, Viva Real e OLX</h2>
        <p className="text-slate-600">
          Este link lista seus imóveis ativos no padrão VRSync, o formato de integração desses três portais. Hoje{" "}
          {ready} {ready === 1 ? "imóvel está" : "imóveis estão"} no envio
          {pending > 0 ? `, e ${pending} ativo(s) ainda têm a ficha incompleta (veja o aviso em cada imóvel)` : ""}.
        </p>
        <p className="break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs">{`${base}/feed/vrsync.xml`}</p>
        {!brand.email && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">
            Falta o e-mail de contato, que os portais exigem. Cadastre a variável CONTATO_EMAIL na Vercel.
          </p>
        )}
        <ol className="list-decimal space-y-1 pl-5 text-slate-700">
          <li>
            No{" "}
            <a className="text-blue-700 underline" href="https://canalpro.grupozap.com" target="_blank" rel="noreferrer">
              Canal Pro
            </a>
            , vá em <strong>Integrações</strong> (ou peça ao seu consultor do Grupo OLX) e escolha integração por XML.
          </li>
          <li>Informe o link acima como a URL do seu feed. A atualização é automática.</li>
          <li>Para Imovelweb, Chaves na Mão, 123i e outros, veja a seção Outros portais logo abaixo.</li>
        </ol>
      </section>

      <section className="space-y-3 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
        <h2 className="font-semibold">Outros portais</h2>
        <p className="text-slate-600">
          Cada portal lê um padrão de XML, e o CRM gera um link para cada padrão. Os links trazem os mesmos imóveis do
          envio para o ZAP ({ready} hoje): ativos, com &quot;Enviar para os portais&quot; marcado e ficha completa. Basta
          cadastrar uma vez; o portal volta ao link sozinho para buscar novidades, e imóvel vendido ou inativado sai do
          anúncio.
        </p>
        <ul className="space-y-3">
          {PORTAL_GUIDES.map((g) => (
            <li key={g.name} className="space-y-2 rounded-lg border border-slate-200 p-3">
              <h3 className="font-medium">
                {g.site ? (
                  <a className="text-blue-700 underline" href={g.site} target="_blank" rel="noreferrer">
                    {g.name}
                  </a>
                ) : (
                  g.name
                )}
              </h3>
              <dl className="space-y-1">
                <dt className="text-xs text-slate-500">Link{g.fallback ? " principal" : ""}: {FEED_LABELS[g.format]}</dt>
                <dd className="break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs">{`${base}${FEED_PATHS[g.format]}`}</dd>
                {g.fallback && (
                  <>
                    <dt className="text-xs text-slate-500">Link alternativo: {FEED_LABELS[g.fallback]}</dt>
                    <dd className="break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs">{`${base}${FEED_PATHS[g.fallback]}`}</dd>
                  </>
                )}
              </dl>
              <ol className="list-decimal space-y-1 pl-5 text-slate-700">
                {g.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              {g.note && <p className="text-xs text-slate-500">{g.note}</p>}
            </li>
          ))}
        </ul>
        <p className="text-xs text-slate-500">
          Mercado Livre Imóveis não lê link de feed: a publicação lá é pela API deles ou por um parceiro homologado.
        </p>
      </section>

      <section className="space-y-3 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
        <h2 className="font-semibold">WhatsApp (API oficial da Meta, uso gratuito)</h2>
        <p className={whatsappConfigured() ? "text-green-700" : "text-amber-800"}>
          {whatsappConfigured() ? "Conectado." : "Ainda não conectado."} Quem te chama vira lead, a conversa aparece no lead e você
          responde pelo CRM em até 24 horas. Receber é grátis e a Meta não cobra as primeiras 1.000 respostas do mês.
        </p>
        <dl className="space-y-1">
          <dt className="text-xs text-slate-500">URL de callback</dt>
          <dd className="break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs">{`${base}/api/whatsapp`}</dd>
          <dt className="text-xs text-slate-500">Token de verificação</dt>
          <dd className="break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs">
            {process.env.WHATSAPP_VERIFY_TOKEN ?? "falta a variável WHATSAPP_VERIFY_TOKEN"}
          </dd>
          <dt className="text-xs text-slate-500">Política de privacidade (a Meta pede)</dt>
          <dd className="break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs">{`${base}/privacidade`}</dd>
        </dl>
        <ol className="list-decimal space-y-1 pl-5 text-slate-700">
          <li>
            Em{" "}
            <a className="text-blue-700 underline" href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer">developers.facebook.com/apps</a>, crie
            um app do tipo <strong>Empresa</strong> com o caso de uso <strong>WhatsApp</strong>, ligado ao seu portfólio do Meta Business.
          </li>
          <li>
            Em <strong>WhatsApp &gt; Configuração da API</strong>, adicione o seu número. Se ele já está no app WhatsApp Business do
            celular, escolha conectar o número existente, para usar os dois juntos. Anote o <strong>ID do número de telefone</strong>.
          </li>
          <li>
            Em <strong>Configurações do negócio &gt; Usuários do sistema</strong>, crie um usuário administrador, dê acesso ao app e à
            conta do WhatsApp e gere um token <strong>sem validade</strong> com as permissões whatsapp_business_messaging e
            whatsapp_business_management.
          </li>
          <li>Em <strong>Configurações do app &gt; Básico</strong>, copie a <strong>Chave secreta do app</strong>.</li>
          <li>
            Em <strong>WhatsApp &gt; Configuração &gt; Webhook</strong>, cole a URL de callback e o token de verificação acima e assine
            o campo <strong>messages</strong>. Depois publique o app (modo Ativo), usando o link da política de privacidade.
          </li>
          <li>
            Na Vercel, cadastre WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID e WHATSAPP_APP_SECRET e faça um novo deploy.
          </li>
        </ol>
      </section>

      <section className="space-y-3 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
        <h2 className="font-semibold">Leads do Facebook e do Instagram direto no funil</h2>
        <p className={metaLeadsConfigured() ? "text-green-700" : "text-amber-800"}>
          {metaLeadsConfigured() ? "Configurado." : "Ainda não configurado."} Quem preenche o formulário de um anúncio de
          cadastro (Lead Ads) entra sozinho no funil que você escolher para cada formulário, com a origem marcada.
        </p>
        <Link href="/configuracoes/leads-redes" className="btn inline-block">
          Configurar leads das redes sociais
        </Link>
      </section>

      <section className="space-y-3 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
        <h2 className="font-semibold">Leads dos portais direto no funil</h2>
        <p className="text-slate-600">
          Quem pede contato no ZAP, Viva Real ou OLX entra sozinho no funil de Venda ou Locação, já ligado ao imóvel pelo
          código. O mesmo vale para o formulário &quot;Quero ser chamado&quot; do seu site. Se o telefone já tem um lead em
          aberto, a mensagem vai para o histórico dele em vez de duplicar.
        </p>
        {process.env.LEADS_WEBHOOK_TOKEN ? (
          <p className="break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs">
            {`${base}/api/leads/grupo-olx?token=${process.env.LEADS_WEBHOOK_TOKEN}`}
          </p>
        ) : (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">Falta a variável LEADS_WEBHOOK_TOKEN na Vercel.</p>
        )}
        <ol className="list-decimal space-y-1 pl-5 text-slate-700">
          <li>
            Envie este link ao Grupo OLX pelo{" "}
            <a className="text-blue-700 underline" href="https://canalpro.grupozap.com" target="_blank" rel="noreferrer">Canal Pro</a>{" "}
            (Integrações &gt; Integração de leads) ou pelo e-mail chamado.integracao@olxbr.com, pedindo para ativar o
            envio de leads por webhook para o seu CRM.
          </li>
          <li>Não compartilhe este link: ele dá acesso para criar leads no seu CRM.</li>
        </ol>
      </section>

      <section className="space-y-2 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
        <h2 className="font-semibold">Marketplace do Facebook</h2>
        <p className="text-slate-600">
          A Meta não libera publicação automática no Marketplace para corretores no Brasil. Em cada imóvel, use o botão{" "}
          <strong>Publicar no Marketplace</strong>: ele reúne fotos, título, preço e descrição prontos para colar.
        </p>
      </section>

      <section className="space-y-2 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
        <h2 className="font-semibold">Loft CRM</h2>
        <p className="text-slate-600">Em breve: sincronização de leads e imóveis com a Loft.</p>
      </section>
    </div>
  );
}
