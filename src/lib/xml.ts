/** Utilitários comuns aos feeds XML dos portais. */

const INVALID = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;

export function esc(v: unknown) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(INVALID, "");
}

export function cdata(v: unknown) {
  const s = String(v ?? "")
    .replace(INVALID, "")
    .replace(/]]>/g, "]]]]><![CDATA[>");
  return `<![CDATA[${s}]]>`;
}

/** Tag com valor; some quando o valor está vazio. */
export function tag(name: string, value: unknown, attrs = "") {
  if (value == null || value === "") return "";
  return `<${name}${attrs}>${esc(value)}</${name}>`;
}

/** Tag sempre presente, vazia quando não há valor (portais que exigem todas as tags). */
export function always(name: string, value: unknown) {
  return value == null || value === "" ? `<${name}></${name}>` : `<${name}>${esc(value)}</${name}>`;
}

/** Endereço público do site, usado nos links do feed. */
export function siteBase(request: Request) {
  return (process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).replace(/\/$/, "");
}

export function xmlResponse(xml: string) {
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
