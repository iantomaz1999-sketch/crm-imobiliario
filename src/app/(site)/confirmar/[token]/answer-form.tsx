"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

function Submit({ children, className }: { children: React.ReactNode; className: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending}>
      {pending ? "Enviando..." : children}
    </button>
  );
}

export default function AnswerForm({
  token,
  isRent,
  action,
}: {
  token: string;
  isRent: boolean;
  action: (fd: FormData) => Promise<void>;
}) {
  const [mode, setMode] = useState<"menu" | "corrigir" | "saiu">("menu");

  if (mode === "corrigir") {
    return (
      <form action={action} className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="answer" value="corrigir" />
        <p className="font-semibold text-brand-900">O que precisa mudar?</p>
        <div className="grid grid-cols-2 gap-3">
          {!isRent && (
            <div>
              <label className="label">Novo preço de venda (R$)</label>
              <input className="input" name="new_sale_price" inputMode="decimal" placeholder="Opcional" />
            </div>
          )}
          <div>
            <label className="label">Novo aluguel (R$)</label>
            <input className="input" name="new_rent_price" inputMode="decimal" placeholder="Opcional" />
          </div>
        </div>
        <div>
          <label className="label">Outras correções</label>
          <textarea className="input" name="note" rows={3} placeholder="Ex.: o condomínio agora é R$ 650; trocamos o piso da sala..." />
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-ghost" onClick={() => setMode("menu")}>Voltar</button>
          <Submit className="btn flex-1">Enviar correções</Submit>
        </div>
      </form>
    );
  }

  if (mode === "saiu") {
    return (
      <div className="space-y-2">
        <p className="font-semibold text-brand-900">O que aconteceu?</p>
        {[
          ["vendido", "Foi vendido"],
          ["alugado", "Foi alugado"],
          ["indisponivel", "Não quero mais anunciar por enquanto"],
        ].map(([value, label]) => (
          <form key={value} action={action}>
            <input type="hidden" name="token" value={token} />
            <input type="hidden" name="answer" value={value} />
            <Submit className="btn-ghost w-full justify-start py-3 text-base">{label}</Submit>
          </form>
        ))}
        <button type="button" className="w-full py-2 text-sm text-slate-500 underline" onClick={() => setMode("menu")}>
          Voltar
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <form action={action}>
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="answer" value="disponivel" />
        <Submit className="flex w-full items-center justify-center rounded-xl bg-green-600 px-4 py-4 text-base font-semibold text-white hover:bg-green-700">
          ✓ Está tudo certo e disponível
        </Submit>
      </form>
      <button type="button" onClick={() => setMode("corrigir")} className="btn-ghost w-full py-3 text-base">
        Preciso corrigir algo
      </button>
      <button type="button" onClick={() => setMode("saiu")} className="btn-ghost w-full py-3 text-base">
        Não está mais disponível
      </button>
    </div>
  );
}
