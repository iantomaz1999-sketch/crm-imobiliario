import type { requireUser } from "@/lib/supabase/server";
import { createStage, deleteFunnel, deleteStage, moveStage, updateFunnel, updateStage } from "@/app/actions/funnels";
import type { Funnel, Stage } from "@/lib/types";
import { SaveButton } from "./settings-shell";

const KIND_LABELS = { open: "Em andamento", won: "Ganho", lost: "Perdido" } as const;

/** Ajustes do funil que está na tela: nome, etapas e exclusão. */
export default async function FunnelSettings({
  supabase,
  funnel,
  stages,
  allStages,
}: {
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"];
  funnel: Funnel;
  stages: Stage[];
  allStages: Pick<Stage, "id" | "funnel_id" | "name">[];
}) {
  // Conta todos os leads do funil, mesmo quando o quadro está filtrado por uma busca.
  const [{ data: leads }, { data: others }] = await Promise.all([
    supabase.from("leads").select("stage_id").eq("funnel_id", funnel.id).returns<{ stage_id: string }[]>(),
    supabase.from("funnels").select("id, name").neq("id", funnel.id).order("position").returns<Pick<Funnel, "id" | "name">[]>(),
  ]);
  const totalLeads = leads?.length ?? 0;
  const counts = new Map<string, number>();
  leads?.forEach((l) => counts.set(l.stage_id, (counts.get(l.stage_id) ?? 0) + 1));

  return (
    <>
      <form
        key={JSON.stringify([funnel.id, funnel.name, funnel.segment, funnel.description])}
        action={updateFunnel}
        className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200"
      >
        <input type="hidden" name="id" value={funnel.id} />
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            <span className="label">Nome do funil</span>
            <input className="input" name="name" defaultValue={funnel.name} required />
          </label>
          <label>
            <span className="label">Segmento</span>
            <input className="input" name="segment" defaultValue={funnel.segment ?? ""} />
          </label>
        </div>
        <label className="block">
          <span className="label">Descrição</span>
          <input className="input" name="description" defaultValue={funnel.description ?? ""} />
        </label>
        <SaveButton>Salvar funil</SaveButton>
      </form>

      <section className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <h3 className="font-semibold">Etapas</h3>
        <p className="mb-3 mt-1 text-xs text-slate-500">
          Use ↑ ↓ para mudar a ordem. Marque &quot;Pede comissão&quot; nas etapas de negociação.
        </p>
        <ul className="space-y-2">
          {stages.map((s, i) => {
            const n = counts.get(s.id) ?? 0;
            return (
              <li key={s.id} className="space-y-2 rounded-lg border border-slate-200 p-3">
                {/* A chave muda quando a etapa é salva, para os campos mostrarem o que ficou gravado. */}
                <form
                  key={JSON.stringify([s.name, s.color, s.kind, s.followup_days, s.asks_commission])}
                  action={updateStage}
                  className="space-y-2"
                >
                  <input type="hidden" name="id" value={s.id} />
                  <div className="flex items-center gap-2">
                    <input type="color" name="color" defaultValue={s.color} className="h-8 w-8 shrink-0 rounded" aria-label="Cor" />
                    <input className="input min-w-0 flex-1" name="name" defaultValue={s.name} required aria-label="Nome da etapa" />
                    <select className="input w-auto! shrink-0" name="kind" defaultValue={s.kind} aria-label="Tipo da etapa">
                      {Object.entries(KIND_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <label className="flex items-center gap-1 whitespace-nowrap text-xs text-slate-600" title="Avisa no painel quando o lead fica esse tempo sem contato nesta etapa">
                      Follow-up em
                      <input className="input w-16!" type="number" min={1} name="followup_days" defaultValue={s.followup_days ?? 3} />
                      dias
                    </label>
                    <label className="flex items-center gap-1 whitespace-nowrap text-xs text-slate-600" title="Ao mover o lead para esta etapa, o CRM abre um campo para informar a comissão do negócio">
                      <input type="checkbox" name="asks_commission" defaultChecked={s.asks_commission} />
                      Pede comissão
                    </label>
                    <SaveButton className="btn-ghost ml-auto">Salvar</SaveButton>
                  </div>
                </form>
                <div className="flex flex-wrap items-start gap-1 border-t border-slate-100 pt-2">
                  <form action={moveStage}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="direction" value="up" />
                    <button className="btn-ghost px-3 py-1 disabled:opacity-40" disabled={i === 0} aria-label={`Subir ${s.name}`}>↑</button>
                  </form>
                  <form action={moveStage}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="direction" value="down" />
                    <button className="btn-ghost px-3 py-1 disabled:opacity-40" disabled={i === stages.length - 1} aria-label={`Descer ${s.name}`}>↓</button>
                  </form>
                  {n === 0 ? (
                    <form action={deleteStage} className="ml-auto">
                      <input type="hidden" name="id" value={s.id} />
                      <button className="px-2 py-1 text-sm text-red-600 hover:underline">Excluir</button>
                    </form>
                  ) : (
                    <details className="ml-auto open:w-full">
                      <summary className="cursor-pointer list-none px-2 py-1 text-right text-sm text-red-600 hover:underline">
                        Excluir ({n} {n === 1 ? "lead" : "leads"})
                      </summary>
                      <form action={deleteStage} className="mt-1 space-y-2 rounded-lg bg-red-50 p-3 text-sm">
                        <input type="hidden" name="id" value={s.id} />
                        <label className="block">
                          <span className="label">{n === 1 ? "Mover o lead para" : `Mover os ${n} leads para`}</span>
                          <select className="input" name="move_to" required defaultValue="">
                            <option value="" disabled>Escolha a etapa...</option>
                            {stages
                              .filter((o) => o.id !== s.id)
                              .map((o) => (
                                <option key={o.id} value={o.id}>{o.name}</option>
                              ))}
                          </select>
                        </label>
                        <SaveButton className="btn w-full bg-red-600 hover:bg-red-700">Mover e excluir etapa</SaveButton>
                      </form>
                    </details>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <form action={createStage} className="mt-4 flex items-center gap-2">
          <input type="hidden" name="funnel_id" value={funnel.id} />
          <input type="color" name="color" defaultValue="#64748b" className="h-8 w-8 shrink-0 rounded" aria-label="Cor da nova etapa" />
          <input className="input min-w-0 flex-1" name="name" placeholder="Nova etapa" required aria-label="Nome da nova etapa" />
          <SaveButton className="btn shrink-0">Adicionar etapa</SaveButton>
        </form>
      </section>

      <details className="rounded-xl bg-white p-4 ring-1 ring-red-200">
        <summary className="cursor-pointer font-semibold text-red-700">Excluir este funil</summary>
        <form action={deleteFunnel} className="mt-3 space-y-3 text-sm">
          <input type="hidden" name="id" value={funnel.id} />
          {totalLeads > 0 ? (
            <label className="block">
              <span className="label">
                {totalLeads === 1 ? "Este funil tem 1 lead. Para onde ele vai?" : `Este funil tem ${totalLeads} leads. Para onde eles vão?`}
              </span>
              <select className="input" name="move_to" required defaultValue="">
                <option value="" disabled>Escolha...</option>
                {others?.map((f) => (
                  <optgroup key={f.id} label={f.name}>
                    {allStages
                      .filter((st) => st.funnel_id === f.id)
                      .map((st) => (
                        <option key={st.id} value={st.id}>{f.name} → {st.name}</option>
                      ))}
                  </optgroup>
                ))}
                <option value="excluir">Excluir os leads junto (não dá para desfazer)</option>
              </select>
            </label>
          ) : (
            <p className="text-slate-600">O funil está vazio. As etapas serão excluídas junto.</p>
          )}
          <p className="text-xs text-slate-500">
            Se só quiser tirar o funil do menu sem apagar nada, use &quot;Arquivar&quot; em &quot;Todos os funis&quot;.
          </p>
          <SaveButton className="btn bg-red-600 hover:bg-red-700">Excluir funil</SaveButton>
        </form>
      </details>
    </>
  );
}
