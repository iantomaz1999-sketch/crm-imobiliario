import { requireUser } from "@/lib/supabase/server";
import { deleteTemplate, saveTemplate } from "@/app/actions/crm";
import { TEMPLATE_HELP } from "@/lib/templates";
import type { Funnel, MessageTemplate, Stage } from "@/lib/types";

export default async function TemplatesPage() {
  const { supabase } = await requireUser();
  const [{ data: templates }, { data: funnels }, { data: stages }] = await Promise.all([
    supabase.from("message_templates").select("*").order("position").returns<MessageTemplate[]>(),
    supabase.from("funnels").select("*").eq("archived", false).order("position").returns<Funnel[]>(),
    supabase.from("stages").select("*").order("position").returns<Stage[]>(),
  ]);

  function stageSelect(value: string | null) {
    return (
      <select className="input" name="stage_id" defaultValue={value ?? ""}>
        <option value="">Qualquer etapa</option>
        {funnels?.map((f) => (
          <optgroup key={f.id} label={f.name}>
            {stages
              ?.filter((s) => s.funnel_id === f.id)
              .map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
          </optgroup>
        ))}
      </select>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <div>
        <h1 className="text-lg font-semibold">Mensagens prontas de WhatsApp</h1>
        <p className="text-sm text-slate-600">
          A mensagem ligada a uma etapa aparece primeiro no lead e no alerta de follow-up. {TEMPLATE_HELP}
        </p>
      </div>

      {templates?.map((t) => (
        <div key={t.id} className="space-y-2 rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <form action={saveTemplate} className="space-y-2">
            <input type="hidden" name="id" value={t.id} />
            <div className="grid gap-2 sm:grid-cols-2">
              <input className="input" name="name" defaultValue={t.name} required />
              {stageSelect(t.stage_id)}
            </div>
            <textarea className="input" name="body" rows={3} defaultValue={t.body} required />
            <button className="btn-ghost">Salvar</button>
          </form>
          <form action={deleteTemplate}>
            <input type="hidden" name="id" value={t.id} />
            <button className="text-xs text-red-600 hover:underline">Excluir</button>
          </form>
        </div>
      ))}

      <form action={saveTemplate} className="space-y-2 rounded-xl bg-accent-50 p-4 ring-1 ring-accent-100">
        <h2 className="font-semibold">Nova mensagem</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <input className="input" name="name" placeholder="Nome (ex.: Pós-visita)" required />
          {stageSelect(null)}
        </div>
        <textarea className="input" name="body" rows={3} placeholder="Oi, {nome}! ..." required />
        <button className="btn">Adicionar</button>
      </form>
    </div>
  );
}
