"use client";

import { useState } from "react";
import WhatsAppSend from "@/components/whatsapp-send";

/** Mensagens prontas para o lead: escolhe, ajusta o texto e envia pelo WhatsApp. */
export default function MessagePicker({
  phone,
  leadId,
  options,
}: {
  phone: string | null;
  leadId: string;
  options: { id: string; name: string; text: string; suggested: boolean }[];
}) {
  const [text, setText] = useState(options.find((o) => o.suggested)?.text ?? "");
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => setText(o.text)}
            className={`rounded-full px-2.5 py-1 text-xs ring-1 ${
              o.suggested ? "bg-accent-50 ring-accent-300" : "bg-white ring-slate-200"
            } hover:bg-slate-50`}
          >
            {o.name}
          </button>
        ))}
      </div>
      <textarea
        className="input"
        rows={4}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Escolha uma mensagem acima ou escreva aqui"
      />
      <WhatsAppSend phone={phone} text={text} leadId={leadId} label="Enviar no WhatsApp" className="btn-accent" />
    </div>
  );
}
