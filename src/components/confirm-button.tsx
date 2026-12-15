"use client";

import { useTransition } from "react";
import { markConfirmationRequested } from "@/app/actions/confirmation";

/** Abre o WhatsApp com a mensagem de confirmação pronta e registra o pedido. */
export default function ConfirmButton({
  propertyId,
  href,
  label = "Pedir confirmação no WhatsApp",
  className = "btn",
}: {
  propertyId: string;
  href: string | null;
  label?: string;
  className?: string;
}) {
  const [pending, start] = useTransition();
  if (!href) {
    return <span className="text-xs text-slate-500">Cadastre o telefone do proprietário para enviar.</span>;
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={className}
      aria-disabled={pending}
      onClick={() => start(() => markConfirmationRequested(propertyId))}
    >
      {label}
    </a>
  );
}
