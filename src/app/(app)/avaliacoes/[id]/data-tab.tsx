import MoneyInput from "@/components/money-input";
import { saveAppraisalData } from "@/app/actions/appraisals";
import { FIELD_GROUPS, QUESITO_ORIGINS, type Field } from "@/lib/ptam/fields";
import { APPRAISAL_STATUS_LABELS, DOC_TYPE_LABELS, lifeOf, type Appraisal } from "@/lib/ptam/model";

function Input({ f, value }: { f: Field; value: unknown }) {
  const v = value == null ? "" : String(value);
  if (f.kind === "textarea") return <textarea className="input min-h-20" name={f.key} defaultValue={v} />;
  if (f.kind === "select")
    return (
      <select className="input" name={f.key} defaultValue={v}>
        <option value="">—</option>
        {f.options!.map(([k, label]) => (
          <option key={k} value={k}>{label}</option>
        ))}
        {v && !f.options!.some(([k]) => k === v) && <option value={v}>{v}</option>}
      </select>
    );
  return (
    <input
      className="input"
      name={f.key}
      type={f.kind === "date" ? "date" : "text"}
      inputMode={f.kind === "number" ? "decimal" : undefined}
      defaultValue={v}
    />
  );
}

export default function DataTab({ appraisal: a }: { appraisal: Appraisal }) {
  const judicial = a.doc_type !== "ptam";
  const quesitos = a.data.quesitos ?? [];
  const qRows = [...quesitos, ...Array.from({ length: 3 }, () => ({ origem: "Juízo", numero: "", pergunta: "", resposta: "" }))];

  return (
    <form action={saveAppraisalData} className="space-y-4">
      <input type="hidden" name="id" value={a.id} />
      <input type="hidden" name="aba" value="dados" />

      <section className="card grid gap-3 p-4 sm:grid-cols-4">
        <h2 className="font-semibold sm:col-span-4">Trabalho</h2>
        <div>
          <label className="label">Nº do documento</label>
          <input className="input" name="number" defaultValue={a.number} />
        </div>
        <div>
          <label className="label">Documento</label>
          <select className="input" name="doc_type" defaultValue={a.doc_type}>
            {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Finalidade</label>
          <select className="input" name="purpose" defaultValue={a.purpose}>
            <option value="venda">Valor de venda</option>
            <option value="locacao">Valor de locação</option>
          </select>
        </div>
        <div>
          <label className="label">Situação</label>
          <select className="input" name="status" defaultValue={a.status}>
            {Object.entries(APPRAISAL_STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Data de referência</label>
          <input className="input" type="date" name="reference_date" defaultValue={a.reference_date ?? ""} />
          <p className="mt-1 text-xs text-slate-500">vazio = data da vistoria</p>
        </div>
        <div>
          <label className="label">Honorários (R$)</label>
          <MoneyInput name="fee" defaultValue={a.fee} />
          <p className="mt-1 text-xs text-slate-500">referência: 0,5% a 1% do valor</p>
        </div>
        <div className="flex items-center gap-2 pt-5 text-sm">
          <input type="hidden" name="fee_paid_present" value="1" />
          <input type="checkbox" name="fee_paid" id="fee_paid" defaultChecked={a.fee_paid} />
          <label htmlFor="fee_paid">Honorários recebidos</label>
        </div>
        <div>
          <label className="label">Entregue em</label>
          <input className="input" type="date" name="delivered_at" defaultValue={a.delivered_at ?? ""} />
        </div>
      </section>

      {FIELD_GROUPS.filter((g) => !g.judicial || judicial).map((g) => (
        <section key={g.id} className="card grid gap-3 p-4 sm:grid-cols-3">
          <h2 className="font-semibold sm:col-span-3">
            {g.title} <span className="text-xs font-normal text-slate-500">{g.ptam}</span>
          </h2>
          {g.fields.map((f) => (
            <div key={f.key} className={f.wide ? "sm:col-span-3" : f.kind === "textarea" ? "sm:col-span-3 lg:col-span-1" : ""}>
              <label className="label">{f.label}</label>
              <Input f={f} value={a.data[f.key]} />
              {f.key === "vida_util" && !a.data.vida_util ? (
                <p className="mt-1 text-xs text-slate-500">Pela tabela: {lifeOf(a)} anos</p>
              ) : (
                f.hint && <p className="mt-1 text-xs text-slate-500">{f.hint}</p>
              )}
            </div>
          ))}
        </section>
      ))}

      {judicial && (
        <section className="card space-y-3 p-4">
          <h2 className="font-semibold">Quesitos (art. 473, IV)</h2>
          <p className="text-xs text-slate-500">Responda todos de forma conclusiva. Linhas sem pergunta são ignoradas.</p>
          <input type="hidden" name="q_count" value={qRows.length} />
          {qRows.map((q, i) => (
            <div key={i} className="grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-6">
              <select className="input" name={`q_origem_${i}`} defaultValue={q.origem}>
                {[...new Set([...QUESITO_ORIGINS, q.origem])].map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
              <input className="input" name={`q_numero_${i}`} defaultValue={q.numero} placeholder="Nº" />
              <textarea className="input sm:col-span-4" name={`q_pergunta_${i}`} defaultValue={q.pergunta} placeholder="Pergunta" />
              <textarea className="input sm:col-span-6" name={`q_resposta_${i}`} defaultValue={q.resposta} placeholder="Resposta" />
            </div>
          ))}
        </section>
      )}

      <div className="sticky bottom-20 flex justify-end lg:bottom-4">
        <button className="btn shadow-lg">Salvar dados</button>
      </div>
    </form>
  );
}
