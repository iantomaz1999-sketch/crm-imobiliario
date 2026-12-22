import { createFunnel } from "@/app/actions/funnels";

export default function NewFunnelForm() {
  return (
    <form action={createFunnel} className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <h3 className="font-semibold">Novo funil</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className="label">Nome *</span>
          <input className="input" name="name" placeholder="Ex.: Lançamentos" required />
        </label>
        <label>
          <span className="label">Segmento</span>
          <input className="input" name="segment" placeholder="Ex.: alto padrão, rural, comercial" />
        </label>
      </div>
      <button className="btn">Criar funil</button>
    </form>
  );
}
