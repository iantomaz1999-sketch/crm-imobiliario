import { createHmac, timingSafeEqual } from "node:crypto";
import { createPublicClient, withRpcKey } from "@/lib/supabase/public";

/**
 * Webhook do WhatsApp Cloud API.
 * Cadastre no app da Meta (WhatsApp > Configuração): https://SEU-SITE/api/whatsapp
 * com o token de verificação da variável WHATSAPP_VERIFY_TOKEN, e assine o campo "messages".
 */

// Verificação do webhook pela Meta
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;
  if (expected && q.get("hub.mode") === "subscribe" && q.get("hub.verify_token") === expected) {
    return new Response(q.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("forbidden", { status: 403 });
}

function validSignature(raw: string, header: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret || !header?.startsWith("sha256=")) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex"));
  const given = Buffer.from(header.slice(7));
  return expected.length === given.length && timingSafeEqual(expected, given);
}

type WaMessage = {
  from: string;
  id: string;
  timestamp?: string;
  type: string;
  text?: { body?: string };
  button?: { text?: string };
  interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
  image?: { caption?: string };
  video?: { caption?: string };
  document?: { caption?: string; filename?: string };
  location?: { name?: string; address?: string; latitude?: number; longitude?: number };
};

const LABELS: Record<string, string> = {
  image: "📷 Foto",
  video: "🎥 Vídeo",
  audio: "🎤 Áudio",
  document: "📄 Documento",
  sticker: "Figurinha",
  location: "📍 Localização",
  contacts: "👤 Contato",
};

/** Texto que aparece no CRM para cada tipo de mensagem. */
function describe(m: WaMessage) {
  if (m.type === "text") return m.text?.body ?? "";
  if (m.type === "button") return m.button?.text ?? "";
  if (m.type === "interactive") return m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? "";
  const caption = m.image?.caption ?? m.video?.caption ?? m.document?.caption ?? m.document?.filename ?? "";
  if (m.type === "location" && m.location) {
    const l = m.location;
    return `${LABELS.location}: ${[l.name, l.address].filter(Boolean).join(", ")} https://maps.google.com/?q=${l.latitude},${l.longitude}`;
  }
  const label = LABELS[m.type] ?? `Mensagem (${m.type})`;
  return caption ? `${label}: ${caption}` : `${label} (abra no WhatsApp para ver)`;
}

export async function POST(request: Request) {
  const raw = await request.text();
  if (!validSignature(raw, request.headers.get("x-hub-signature-256"))) {
    return new Response("assinatura inválida", { status: 401 });
  }
  let payload: { entry?: { changes?: { value?: Record<string, unknown> }[] }[] };
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("json inválido", { status: 400 });
  }

  const supabase = createPublicClient();
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value ?? {};
      const contacts = (value.contacts ?? []) as { wa_id?: string; profile?: { name?: string } }[];
      for (const m of (value.messages ?? []) as WaMessage[]) {
        const name = contacts.find((c) => c.wa_id === m.from)?.profile?.name ?? contacts[0]?.profile?.name ?? null;
        const { error } = await supabase.rpc("whatsapp_receive", withRpcKey({
          p_wa_id: m.from,
          p_name: name,
          p_wa_message_id: m.id,
          p_body: describe(m),
          p_type: m.type,
          p_sent_at: m.timestamp ? new Date(Number(m.timestamp) * 1000).toISOString() : null,
        }));
        if (error) console.error("whatsapp_receive", error.message);
      }
      for (const s of (value.statuses ?? []) as { id: string; status: string }[]) {
        await supabase.rpc("whatsapp_status", withRpcKey({ p_wa_message_id: s.id, p_status: s.status }));
      }
    }
  }
  // A Meta só precisa de 200; qualquer outra resposta faz ela tentar de novo.
  return new Response("ok", { status: 200 });
}
