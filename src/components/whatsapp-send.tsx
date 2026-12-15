"use client";

import { useTransition } from "react";
import { logWhatsapp } from "@/app/actions/crm";
import { whatsappLink } from "@/lib/format";

/** Abre o WhatsApp com a mensagem pronta e, se houver lead, registra o envio no histórico. */
export default function WhatsAppSend({
  phone,
  text,
  leadId,
  label = "WhatsApp",
  className = "btn-ghost",
}: {
  phone: string | null;
  text: string;
  leadId?: string;
  label?: string;
  className?: string;
}) {
  const [pending, start] = useTransition();
  if (!phone) return <span className="text-xs text-slate-400">sem telefone</span>;
  return (
    <button
      type="button"
      className={className}
      disabled={pending}
      onClick={() => {
        window.open(whatsappLink(phone, text), "_blank", "noopener");
        if (leadId) start(() => logWhatsapp(leadId, text));
      }}
    >
      {label}
    </button>
  );
}
