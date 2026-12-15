"use client";

import { useActionState, useEffect, useRef } from "react";
import { sendWhatsappReply } from "@/app/actions/whatsapp";

export default function WhatsappReply({ leadId }: { leadId: string }) {
  const [state, action, pending] = useActionState(sendWhatsappReply, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={action} className="space-y-2">
      <input type="hidden" name="lead_id" value={leadId} />
      <textarea className="input" name="body" rows={2} placeholder="Responder pelo CRM" required maxLength={4096} />
      <div className="flex items-center gap-2">
        {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
        <button className="btn-accent ml-auto" disabled={pending}>
          {pending ? "Enviando..." : "Enviar"}
        </button>
      </div>
    </form>
  );
}
