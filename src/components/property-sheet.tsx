import Logo from "@/components/logo";
import { brand } from "@/lib/brand";
import { brl } from "@/lib/format";
import { FEATURE_GROUPS, RENT_GUARANTEES, USAGE_LABELS } from "@/lib/portals";
import {
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_TYPE_GROUPS,
  PROPERTY_TYPE_LABELS,
  type Property,
} from "@/lib/types";

/** Ficha de cadastro para imprimir: preenchida com os dados do imóvel, ou em branco para captação. */

function Row({ label, value, wide = false }: { label: string; value?: string | number | null; wide?: boolean }) {
  return (
    <div className={`border-b border-slate-300 pb-1 ${wide ? "col-span-2 sm:col-span-4" : ""}`}>
      <div className="text-[10px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className="min-h-5 text-sm">{value ?? ""}</div>
    </div>
  );
}

function Box({ checked }: { checked?: boolean }) {
  return (
    <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center border border-slate-500 text-[10px] leading-none">
      {checked ? "✕" : ""}
    </span>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="break-inside-avoid space-y-2">
      <h2 className="border-b-2 border-accent-500 pb-0.5 text-xs font-bold uppercase tracking-wider">{title}</h2>
      {children}
    </section>
  );
}

const yesNo = (v: boolean | null | undefined) => (v == null ? null : v ? "Sim" : "Não");
const money = (v: number | null | undefined) => (v == null ? null : brl(v));
const area = (v: number | null | undefined) => (v == null ? null : `${v.toLocaleString("pt-BR")} m²`);

export default function PropertySheet({ property: p }: { property?: Property }) {
  const blank = !p;
  return (
    <article className="mx-auto w-full max-w-4xl space-y-4 bg-white p-6 text-slate-900 print:max-w-none print:p-0">
      <header className="flex items-center gap-4 border-b border-slate-300 pb-3">
        <Logo layout="full" className="h-16 w-auto" />
        <div className="ml-auto text-right">
          <div className="text-lg font-bold">Ficha de cadastro de imóvel</div>
          <div className="text-xs text-slate-500">
            {brand.creci}
            {p?.code ? ` · Cód. ${p.code}` : " · Cód. ________"}
          </div>
        </div>
      </header>

      <Block title="Anúncio">
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {Object.entries(PROPERTY_PURPOSE_LABELS).map(([k, v]) => (
            <label key={k} className="flex items-center gap-1.5">
              <Box checked={p?.purpose === k} /> {v}
            </label>
          ))}
          <span className="text-slate-300">|</span>
          {Object.entries(USAGE_LABELS).map(([k, v]) => (
            <label key={k} className="flex items-center gap-1.5">
              <Box checked={p?.usage === k} /> {v}
            </label>
          ))}
        </div>
        {blank ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
            {PROPERTY_TYPE_GROUPS.flatMap((g) => g.types).map(([k, label]) => (
              <label key={k} className="flex items-center gap-1.5">
                <Box /> {label}
              </label>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Row label="Tipo" value={PROPERTY_TYPE_LABELS[p.type] ?? p.type} />
            <Row label="Título" value={p.title} wide />
          </div>
        )}
        {blank && <Row label="Título do anúncio" wide />}
      </Block>

      <Block title="Valores">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Row label="Preço de venda" value={money(p?.sale_price)} />
          <Row label="Aluguel mensal" value={money(p?.rent_price)} />
          <Row label="Condomínio (mês)" value={money(p?.condo_fee)} />
          <Row label="IPTU (ano)" value={money(p?.iptu)} />
          <Row label="Aceita financiamento" value={blank ? "(  ) Sim   (  ) Não" : yesNo(p.accepts_financing)} />
          <Row label="Aceita permuta" value={blank ? "(  ) Sim   (  ) Não" : yesNo(p.accepts_exchange)} />
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
          <span className="text-[10px] uppercase tracking-wide text-slate-500">Garantias na locação</span>
          {Object.entries(RENT_GUARANTEES).map(([k, g]) => (
            <label key={k} className="flex items-center gap-1.5">
              <Box checked={p?.rent_guarantees?.includes(k)} /> {g.label}
            </label>
          ))}
        </div>
      </Block>

      <Block title="Características">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Row label="Área útil / construída" value={area(p?.area_useful)} />
          <Row label="Área total / terreno" value={area(p?.area_total)} />
          <Row label="Quartos" value={p?.bedrooms} />
          <Row label="Suítes" value={p?.suites} />
          <Row label="Banheiros" value={p?.bathrooms} />
          <Row label="Vagas" value={p?.parking} />
          <Row label="Andar / andares do prédio" value={p && (p.unit_floor != null || p.building_floors != null) ? `${p.unit_floor ?? "-"} / ${p.building_floors ?? "-"}` : null} />
          <Row label="Ano de construção" value={p?.year_built} />
        </div>
      </Block>

      <Block title="Itens">
        <div className="grid gap-3 sm:grid-cols-2">
          {FEATURE_GROUPS.map((g) => (
            <div key={g.title} className="break-inside-avoid">
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{g.title}</div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs">
                {g.items.map(([f]) => (
                  <label key={f} className="flex items-center gap-1.5">
                    <Box checked={p?.features.includes(f)} /> {f}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Block>

      <Block title="Localização">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Row label="CEP" value={p?.zip} />
          <Row label="Rua" value={p?.street} wide />
          <Row label="Número" value={p?.number} />
          <Row label="Complemento" value={p?.complement} />
          <Row label="Bairro" value={p?.neighborhood} />
          <Row label="Cidade / UF" value={p ? [p.city, p.state].filter(Boolean).join(" / ") : null} />
        </div>
      </Block>

      <Block title="Proprietário">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Row label="Nome" value={p?.owner_name} wide />
          <Row label="WhatsApp" value={p?.owner_phone} />
          <Row label="E-mail" value={p?.owner_email} />
        </div>
      </Block>

      <Block title="Documentação e captação">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Row label="Matrícula" value={p?.registry_number} />
          <Row label="Cartório" value={p?.registry_office} />
          <Row label="Inscrição do IPTU" value={p?.iptu_number} />
          <Row label="Chaves" value={p?.keys_location} />
          <Row label="Exclusividade" value={blank ? "(  ) Sim   (  ) Não" : yesNo(p.exclusive)} />
          <Row
            label="Autorização até"
            value={p?.authorization_until ? new Date(`${p.authorization_until}T12:00:00`).toLocaleDateString("pt-BR") : null}
          />
          <Row label="Comissão" value={p?.commission_pct != null ? `${p.commission_pct.toLocaleString("pt-BR")}%` : null} />
        </div>
        <Row label="Observações" value={p?.owner_notes} wide />
        {blank && <Row label="" wide />}
      </Block>

      <footer className="grid break-inside-avoid grid-cols-2 gap-10 pt-10 text-center text-xs">
        <div className="border-t border-slate-500 pt-1">Proprietário</div>
        <div className="border-t border-slate-500 pt-1">
          {brand.shortName} · {brand.creci}
        </div>
      </footer>
    </article>
  );
}
