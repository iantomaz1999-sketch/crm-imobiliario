import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { submitConfirmation } from "@/app/actions/confirmation";
import { brand } from "@/lib/brand";
import { brl } from "@/lib/format";
import { createPublicClient } from "@/lib/supabase/public";
import { PROPERTY_TYPE_LABELS } from "@/lib/types";
import AnswerForm from "./answer-form";

export const instant = false;

export const metadata: Metadata = {
  title: `Confirmação do seu imóvel | ${brand.shortName}`,
  robots: { index: false, follow: false },
};

type Row = {
  code: string;
  title: string;
  status: string;
  purpose: string;
  type: string;
  sale_price: number | null;
  rent_price: number | null;
  condo_fee: number | null;
  iptu: number | null;
  area_useful: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  parking: number | null;
  street: string | null;
  number: string | null;
  neighborhood: string | null;
  city: string | null;
  cover_url: string | null;
  owner_name: string | null;
  confirmed_at: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const THANKS: Record<string, string> = {
  disponivel: "Obrigado! Seu imóvel segue divulgado normalmente.",
  vendido: "Parabéns pela venda! Já tiramos o anúncio do ar.",
  alugado: "Que ótimo! Já tiramos o anúncio do ar.",
  indisponivel: "Combinado. Pausamos a divulgação do seu imóvel.",
  corrigir: "Obrigado! Recebi as correções e vou atualizar o anúncio.",
};

export default async function ConfirmPage({ params, searchParams }: PageProps<"/confirmar/[token]">) {
  const { token } = await params;
  const { ok, erro } = await searchParams;
  if (!UUID.test(token)) notFound();

  const { data } = await createPublicClient().rpc("get_property_for_confirmation", { p_token: token });
  const p = (data as Row[] | null)?.[0];
  if (!p) notFound();

  const done = typeof ok === "string" ? THANKS[ok] : null;
  const isRent = p.purpose === "locacao";
  const address = [p.street && `${p.street}${p.number ? `, ${p.number}` : ""}`, p.neighborhood, p.city].filter(Boolean).join(" · ");

  return (
    <div className="mx-auto max-w-lg space-y-5 px-4 py-8">
      <div>
        <p className="text-sm font-medium uppercase tracking-wider text-accent-700">Confirmação do imóvel</p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-brand-900">
          {p.owner_name ? `Olá, ${p.owner_name}!` : "Olá!"}
        </h1>
        <p className="mt-1 text-slate-600">
          Confira os dados do seu imóvel como estão no anúncio e me diga se está tudo certo.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        {p.cover_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.cover_url} alt="" className="aspect-[16/9] w-full object-cover" />
        )}
        <div className="space-y-3 p-4">
          <div>
            <p className="text-xs text-slate-500">
              {PROPERTY_TYPE_LABELS[p.type] ?? p.type} · Cód. {p.code}
            </p>
            <p className="font-semibold text-brand-900">{p.title}</p>
            {address && <p className="text-sm text-slate-600">{address}</p>}
          </div>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            {p.purpose !== "locacao" && (
              <div className="rounded-lg bg-brand-50 p-2">
                <dt className="text-xs text-slate-500">Preço de venda</dt>
                <dd className="font-semibold">{brl(p.sale_price) ?? "—"}</dd>
              </div>
            )}
            {p.purpose !== "venda" && (
              <div className="rounded-lg bg-brand-50 p-2">
                <dt className="text-xs text-slate-500">Aluguel</dt>
                <dd className="font-semibold">{p.rent_price != null ? `${brl(p.rent_price)}/mês` : "—"}</dd>
              </div>
            )}
            {p.condo_fee != null && (
              <div className="rounded-lg bg-brand-50 p-2">
                <dt className="text-xs text-slate-500">Condomínio</dt>
                <dd className="font-semibold">{brl(p.condo_fee)}/mês</dd>
              </div>
            )}
            {p.iptu != null && (
              <div className="rounded-lg bg-brand-50 p-2">
                <dt className="text-xs text-slate-500">IPTU</dt>
                <dd className="font-semibold">{brl(p.iptu)}/ano</dd>
              </div>
            )}
          </dl>
          <p className="text-sm text-slate-600">
            {[
              p.area_useful != null && `${p.area_useful} m²`,
              p.bedrooms != null && `${p.bedrooms} quartos`,
              p.bathrooms != null && `${p.bathrooms} banheiros`,
              p.parking != null && `${p.parking} vagas`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>

      {done ? (
        <div className="rounded-2xl bg-green-50 p-5 text-center text-green-900 ring-1 ring-green-200">
          <p className="text-lg font-semibold">✓ Resposta recebida</p>
          <p className="mt-1">{done}</p>
          <p className="mt-3 text-sm text-green-800">Pode fechar esta página. Se mudar algo, é só abrir o link de novo.</p>
        </div>
      ) : (
        <>
          {erro && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Não consegui registrar. Tente de novo.</p>}
          <AnswerForm token={token} isRent={isRent} action={submitConfirmation} />
        </>
      )}

      <p className="text-center text-xs text-slate-500">
        {brand.shortName} · {brand.tagline} · {brand.creci}
      </p>
    </div>
  );
}
