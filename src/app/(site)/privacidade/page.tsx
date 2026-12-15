import type { Metadata } from "next";
import { brand } from "@/lib/brand";

export const metadata: Metadata = { title: `Política de privacidade | ${brand.shortName}` };

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-4 px-4 py-10 text-sm leading-relaxed text-slate-700">
      <h1 className="font-display text-2xl font-semibold text-brand-900">Política de privacidade</h1>
      <p>
        Esta política explica como {brand.shortName}, {brand.tagline.toLowerCase()} ({brand.creci}), trata os dados pessoais de
        quem entra em contato pelo site, pelos portais imobiliários ou pelo WhatsApp, conforme a Lei Geral de Proteção de Dados
        (Lei nº 13.709/2018).
      </p>
      <h2 className="font-semibold text-brand-900">Quais dados coletamos</h2>
      <p>
        Nome, telefone, e-mail, as mensagens que você envia e as informações sobre o imóvel que procura ou oferece. Não coletamos
        dados de pagamento.
      </p>
      <h2 className="font-semibold text-brand-900">Para que usamos</h2>
      <p>
        Para responder ao seu contato, enviar opções de imóveis, agendar visitas, confirmar dados de imóveis com proprietários e
        conduzir negociações de compra, venda ou locação que você solicitou.
      </p>
      <h2 className="font-semibold text-brand-900">Com quem compartilhamos</h2>
      <p>
        Os dados ficam em sistemas contratados para guardar e operar o atendimento (hospedagem, banco de dados e WhatsApp, da
        Meta). Só compartilhamos dados com proprietários, cartórios, bancos ou seguradoras quando necessário para a negociação que
        você pediu. Não vendemos dados.
      </p>
      <h2 className="font-semibold text-brand-900">Seus direitos</h2>
      <p>
        Você pode pedir acesso, correção ou exclusão dos seus dados e deixar de receber mensagens a qualquer momento
        {brand.whatsapp ? `, pelo WhatsApp ${brand.whatsapp}` : ""}
        {brand.email ? ` ou pelo e-mail ${brand.email}` : ""}.
      </p>
      <h2 className="font-semibold text-brand-900">Por quanto tempo guardamos</h2>
      <p>Enquanto houver atendimento ou negociação em andamento e, depois, pelo prazo exigido por lei.</p>
    </article>
  );
}
