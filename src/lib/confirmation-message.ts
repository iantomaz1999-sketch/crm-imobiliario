import { brand } from "@/lib/brand";
import { whatsappLink } from "@/lib/format";

/** Link do WhatsApp para o proprietário, com a mensagem e o link de confirmação prontos. */
export function confirmationWhatsapp(opts: {
  ownerPhone: string;
  ownerName: string | null;
  title: string;
  code: string;
  token: string;
  siteUrl: string;
  firstTime: boolean;
}) {
  const first = opts.ownerName?.trim().split(" ")[0];
  const link = `${opts.siteUrl.replace(/\/$/, "")}/confirmar/${opts.token}`;
  const text = [
    `Olá${first ? `, ${first}` : ""}! Aqui é ${brand.shortName}, ${brand.tagline.toLowerCase()}.`,
    "",
    opts.firstTime
      ? `Cadastrei o seu imóvel "${opts.title}" (cód. ${opts.code}). Pode conferir se os dados estão certos?`
      : `Passando para confirmar se o seu imóvel "${opts.title}" (cód. ${opts.code}) continua disponível e com os mesmos valores.`,
    "",
    `É só abrir o link e tocar em uma opção, leva 10 segundos: ${link}`,
    "",
    "Obrigado!",
  ].join("\n");
  return whatsappLink(opts.ownerPhone, text);
}
