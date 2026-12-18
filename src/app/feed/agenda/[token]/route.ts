import { createPublicClient } from "@/lib/supabase/public";
import { calendarIcs, type IcsEventInput } from "@/lib/ical";
import { compromissoEvent, taskEvent, visitEvent } from "@/lib/agenda-sync";

/**
 * Link de assinatura da agenda (só leitura): visitas, tarefas com data e compromissos do CRM.
 * No iPhone: Ajustes > Calendário > Contas > Adicionar Conta > Outra > Adicionar Calendário Assinado.
 * Endereço: webcal://SEU-SITE/feed/agenda/TOKEN.ics (o token fica em Mais > Agenda do iPhone).
 */

type Feed = {
  visits: {
    id: string;
    scheduled_at: string;
    confirmed: boolean;
    lead_id: string;
    lead_name: string;
    lead_phone: string | null;
    code: string | null;
    title: string | null;
    address: string | null;
  }[];
  tasks: { id: string; due_at: string; content: string; lead_id: string; lead_name: string }[];
  events: { id: string; title: string; starts_at: string; ends_at: string | null; all_day: boolean; location: string | null; notes: string | null }[];
};

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { data, error } = await createPublicClient().rpc("agenda_feed", { p_token: token.replace(/\.ics$/i, "") });
  if (error || !data) return new Response("not found", { status: 404 });
  const feed = data as Feed;

  const events: IcsEventInput[] = [
    ...feed.visits.map((v) =>
      visitEvent({
        id: v.id,
        scheduled_at: v.scheduled_at,
        confirmed_at: v.confirmed ? v.scheduled_at : null,
        leads: { id: v.lead_id, name: v.lead_name, phone: v.lead_phone },
        properties: v.code
          ? { code: v.code, title: v.title ?? "", street: v.address, number: null, neighborhood: null, city: null }
          : null,
      }),
    ),
    ...feed.tasks.map((t) => taskEvent({ id: t.id, content: t.content, due_at: t.due_at, leads: { id: t.lead_id, name: t.lead_name } })),
    ...feed.events.map((e) => compromissoEvent(e)),
  ];

  return new Response(calendarIcs(events, "CRM Imobiliário"), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="agenda-crm.ics"',
      "Cache-Control": "no-store",
    },
  });
}
