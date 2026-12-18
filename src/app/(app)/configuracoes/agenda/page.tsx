import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { getAgendaRow } from "@/lib/agenda-sync";
import { agendaSecretConfigured, CRM_CALENDAR_NAME } from "@/lib/icloud";
import { connectICloud, disconnectICloud, resetFeedToken, syncNow } from "@/app/actions/agenda";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export default async function AgendaSettingsPage({ searchParams }: PageProps<"/configuracoes/agenda">) {
  const { erro, ok } = await searchParams;
  const { supabase, user } = await requireUser();
  let row = await getAgendaRow(supabase);
  if (!row) {
    await supabase.from("agenda_sync").insert({ user_id: user.id });
    row = await getAgendaRow(supabase);
  }
  const connected = Boolean(row?.icloud_user && row.icloud_password_enc);
  const secretOk = agendaSecretConfigured();
  const host = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const feed = row ? `webcal://${host}/feed/agenda/${row.feed_token}.ics` : null;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <h1 className="text-lg font-semibold">Agenda do iPhone</h1>

      {typeof erro === "string" && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{erro}</p>}
      {ok && (
        <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
          Pronto! A agenda “{CRM_CALENDAR_NAME}” já aparece no Calendário do iPhone.
        </p>
      )}

      <section className="space-y-3 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
        <h2 className="font-semibold">Sincronizar nos dois sentidos (recomendado)</h2>
        <p className="text-slate-600">
          O CRM entra na sua conta do iCloud e cria a agenda <strong>{CRM_CALENDAR_NAME}</strong>. Visitas, tarefas com data e
          compromissos aparecem no Calendário do iPhone na hora. Se você remarcar ou apagar uma visita no iPhone, o CRM
          atualiza sozinho, e o que você marcar no iPhone aparece em <Link className="text-blue-700 underline" href="/agenda">Agenda</Link>.
        </p>

        {connected ? (
          <div className="space-y-2">
            <p>
              Conectado como <strong>{row?.icloud_user}</strong>
              {row?.last_pull_at && <span className="text-slate-500"> · última leitura do iPhone em {fmt(row.last_pull_at)}</span>}
            </p>
            {row?.last_error && <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">Último aviso: {row.last_error}</p>}
            <div className="flex flex-wrap gap-2">
              <form action={syncNow}>
                <button className="btn">Sincronizar agora</button>
              </form>
              <form action={disconnectICloud}>
                <button className="btn-ghost">Desconectar</button>
              </form>
            </div>
          </div>
        ) : !secretOk ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">
            Falta um passo na Vercel: crie a variável <code>AGENDA_SECRET</code> com um texto aleatório longo (ela protege a
            sua senha de app) e faça um novo deploy.
          </p>
        ) : (
          <>
            <ol className="list-decimal space-y-1 pl-5 text-slate-700">
              <li>
                Abra{" "}
                <a className="text-blue-700 underline" href="https://account.apple.com" target="_blank" rel="noreferrer">
                  account.apple.com
                </a>{" "}
                e entre com seu Apple ID.
              </li>
              <li>
                Em <strong>Entrar e Segurança &gt; Senhas de app</strong>, crie uma senha com o nome “CRM”. A Apple mostra algo
                como <code>abcd-efgh-ijkl-mnop</code>.
              </li>
              <li>Cole o e-mail do Apple ID e essa senha abaixo. Não use a sua senha normal da Apple.</li>
            </ol>
            <form action={connectICloud} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <input className="input" name="apple_id" type="email" required placeholder="E-mail do Apple ID" autoComplete="off" data-1p-ignore data-lpignore="true" />
              <input className="input" name="app_password" type="text" required placeholder="Senha de app (xxxx-xxxx-xxxx-xxxx)" autoComplete="off" autoCapitalize="none" spellCheck={false} data-1p-ignore data-lpignore="true" />
              <button className="btn">Conectar</button>
            </form>
          </>
        )}
      </section>

      <section className="space-y-3 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
        <h2 className="font-semibold">Alternativa: só ver os compromissos do CRM no iPhone</h2>
        <p className="text-slate-600">
          Sem senha de app: o iPhone assina este link e mostra as visitas e tarefas do CRM (atualiza sozinho, em geral a cada 15
          minutos a 1 hora). Aqui o caminho é só de ida: o que você mudar no iPhone não volta para o CRM.{" "}
          {connected && <strong>Como a sincronização acima já está ligada, não use este link, senão os eventos aparecem duplicados.</strong>}
        </p>
        {feed && <p className="break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs">{feed}</p>}
        <ol className="list-decimal space-y-1 pl-5 text-slate-700">
          <li>No iPhone, abra este link pelo Safari e toque em <strong>Assinar</strong>, ou:</li>
          <li>
            <strong>Ajustes &gt; Apps &gt; Calendário &gt; Contas de Calendário &gt; Adicionar Conta &gt; Outra &gt; Adicionar
            Calendário Assinado</strong>, cole o link e toque em Seguinte.
          </li>
        </ol>
        <form action={resetFeedToken}>
          <button className="btn-ghost">Gerar link novo</button>
        </form>
      </section>
    </div>
  );
}
