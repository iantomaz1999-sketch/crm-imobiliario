import ConfirmButton from "@/components/confirm-button";
import { confirmationWhatsapp } from "@/lib/confirmation-message";
import { brl } from "@/lib/format";
import { CONFIRM_EVERY_DAYS, CONFIRMATION_LABELS, type Property, type PropertyConfirmation } from "@/lib/types";

function fmt(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
}

export default function ConfirmBox({
  property: p,
  history,
  siteUrl,
  now,
}: {
  property: Property;
  history: PropertyConfirmation[];
  siteUrl: string;
  now: number;
}) {
  const days = p.confirmed_at ? Math.floor((now - new Date(p.confirmed_at).getTime()) / 86_400_000) : null;
  const overdue = days == null || days >= CONFIRM_EVERY_DAYS;
  const href = p.owner_phone
    ? confirmationWhatsapp({
        ownerPhone: p.owner_phone,
        ownerName: p.owner_name,
        title: p.title,
        code: p.code,
        token: p.confirm_token,
        siteUrl,
        firstTime: !p.confirmed_at,
      })
    : null;

  return (
    <div className="card space-y-3 p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold text-brand-900">Confirmação do proprietário</h2>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
            overdue ? "bg-amber-100 text-amber-800" : "bg-green-100 text-green-800"
          }`}
        >
          {days == null ? "Nunca confirmado" : days === 0 ? "Confirmado hoje" : `Confirmado há ${days} dias`}
        </span>
        {p.confirm_requested_at && (
          <span className="text-xs text-slate-500">Último pedido: {fmt(p.confirm_requested_at)}</span>
        )}
        <div className="ml-auto">
          <ConfirmButton propertyId={p.id} href={href} />
        </div>
      </div>
      {history.length > 0 && (
        <ul className="space-y-1 border-t border-slate-100 pt-2">
          {history.map((h) => (
            <li key={h.id} className="text-slate-700">
              <span className="text-xs text-slate-500">{fmt(h.created_at)}</span> · {CONFIRMATION_LABELS[h.answer]}
              {h.new_sale_price != null && ` · venda ${brl(h.new_sale_price)}`}
              {h.new_rent_price != null && ` · aluguel ${brl(h.new_rent_price)}`}
              {h.note && <span className="block pl-4 text-slate-600">“{h.note}”</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
