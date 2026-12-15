/** WhatsApp Cloud API (oficial da Meta). Configuração pelas variáveis da Vercel. Use só no servidor. */
const GRAPH = "https://graph.facebook.com/v26.0";

export function whatsappConfigured() {
  return !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

/** Janela de 24 horas: só dá para mandar texto livre a quem escreveu nesse prazo. */
export const WINDOW_MS = 24 * 60 * 60 * 1000;

export async function sendWhatsappText(to: string, body: string) {
  const res = await fetch(`${GRAPH}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "text",
      text: { preview_url: true, body },
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    messages?: { id: string }[];
    error?: { message?: string; code?: number };
  };
  if (!res.ok || !data.messages?.[0]?.id) {
    return { error: data.error?.message ?? `erro ${res.status}`, code: data.error?.code };
  }
  return { id: data.messages[0].id };
}
