"use client";

import { useActionState, useRef, useState } from "react";
import { saveProperty } from "@/app/actions/properties";
import { createClient } from "@/lib/supabase/client";
import {
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_STATUS_LABELS,
  PROPERTY_TYPE_GROUPS,
  type Photo,
  type Property,
} from "@/lib/types";
import type { OwnerSummary } from "@/app/actions/owners";
import OwnerPicker, { type OwnerDraft } from "./owner-picker";
import { AddressSearch, LocationMap, geocodeText, type FoundAddress } from "./address-locator";
import { FEATURE_GROUPS, HAS_FLOOR, LAND_TYPES, RENT_GUARANTEES, USAGE_LABELS, VRSYNC_TYPES } from "@/lib/portals";

function triValue(v: boolean | null | undefined) {
  return v == null ? "" : v ? "sim" : "nao";
}

function TriSelect({ name, value }: { name: string; value: boolean | null | undefined }) {
  return (
    <select className="input" name={name} defaultValue={triValue(value)}>
      <option value="">Não informado</option>
      <option value="sim">Sim</option>
      <option value="nao">Não</option>
    </select>
  );
}

const MAX_SIDE = 1920;

/** Reduz a foto para no máximo 1920px e JPEG, para carregar rápido e caber nos portais. */
async function resizeImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Falha ao converter a foto"))), "image/jpeg", 0.85),
  );
}

function moneyValue(n: number | null | undefined) {
  return n == null ? "" : n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default function PropertyForm({
  property,
  owner,
  ownerDraft,
}: {
  property?: Property;
  /** Proprietário já vinculado ao imóvel */
  owner?: OwnerSummary | null;
  /** Dados para já abrir o cadastro de um proprietário novo (ex.: vindo da captação) */
  ownerDraft?: OwnerDraft | null;
}) {
  const [state, action, pending] = useActionState(saveProperty, undefined);
  const [photos, setPhotos] = useState<Photo[]>(property?.photos ?? []);
  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [purpose, setPurpose] = useState(property?.purpose ?? "venda");
  const [type, setType] = useState(property?.type ?? "apartamento");
  const [usage, setUsage] = useState<string>(property?.usage ?? "residencial");
  const isLand = LAND_TYPES.has(type);
  const [cepStatus, setCepStatus] = useState<string | null>(null);
  const [lat, setLat] = useState(property?.latitude != null ? String(property.latitude) : "");
  const [lng, setLng] = useState(property?.longitude != null ? String(property.longitude) : "");
  const lastCep = useRef((property?.zip ?? "").replace(/\D/g, ""));
  const formRef = useRef<HTMLFormElement>(null);
  const folder = useRef(property?.id ?? crypto.randomUUID());

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploadError(null);
    const supabase = createClient();
    const list = Array.from(files);
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        const blob = await resizeImage(file);
        const path = `${folder.current}/${crypto.randomUUID()}.jpg`;
        const { error } = await supabase.storage
          .from("imoveis")
          .upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (error) throw error;
        const { data } = supabase.storage.from("imoveis").getPublicUrl(path);
        setPhotos((p) => [...p, { url: data.publicUrl, path }]);
      } catch {
        setUploadError(`Não foi possível enviar ${file.name}.`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
  }

  async function removePhoto(index: number) {
    const photo = photos[index];
    setPhotos((p) => p.filter((_, i) => i !== index));
    await createClient().storage.from("imoveis").remove([photo.path]);
  }

  function makeCover(index: number) {
    setPhotos((p) => (index <= 0 ? p : [p[index], ...p.filter((_, i) => i !== index)]));
  }

  function movePhoto(index: number, delta: number) {
    setPhotos((p) => {
      const j = index + delta;
      if (j < 0 || j >= p.length) return p;
      const next = [...p];
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });
  }

  function setCoords(la: number, lo: number) {
    setLat(la.toFixed(7));
    setLng(lo.toFixed(7));
  }

  /** Preenche os campos de endereço. Com overwrite=false só completa os que estão vazios. */
  function fillAddress(a: FoundAddress, overwrite: boolean) {
    const f = formRef.current;
    if (!f) return;
    const set = (name: string, v?: string) => {
      const el = f.elements.namedItem(name) as HTMLInputElement | null;
      if (el && v && (overwrite || !el.value)) el.value = v;
    };
    set("zip", a.zip);
    set("street", a.street);
    set("number", a.number);
    set("neighborhood", a.neighborhood);
    set("city", a.city);
    set("state", a.state);
    if (a.zip) lastCep.current = a.zip.replace(/\D/g, "");
    if (a.lat != null && a.lng != null) setCoords(a.lat, a.lng);
  }

  async function lookupCep(value: string) {
    const cep = value.replace(/\D/g, "");
    if (cep.length !== 8 || !formRef.current) return;
    // Mesmo CEP de antes: não mexe no pino que a pessoa já acertou
    const changed = cep !== lastCep.current;
    lastCep.current = cep;
    setCepStatus("Buscando CEP...");
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await res.json();
      if (data.erro) {
        setCepStatus("CEP não encontrado.");
        return;
      }
      fillAddress(
        { street: data.logradouro, neighborhood: data.bairro, city: data.localidade, state: data.uf },
        changed,
      );
      setCepStatus(null);
      if (!changed && lat && lng) return;
      // Coordenadas da rua para o pino (OpenStreetMap); a pessoa ajusta no mapa
      const num = (formRef.current.elements.namedItem("number") as HTMLInputElement | null)?.value;
      const street = [data.logradouro, num].filter(Boolean).join(", ");
      let geo = await geocodeText([street, data.localidade, data.uf].filter(Boolean).join(", "));
      if (!geo[0]) geo = await geocodeText([data.logradouro, data.bairro, data.localidade, data.uf].filter(Boolean).join(", "));
      if (geo[0]) setCoords(Number(geo[0].lat), Number(geo[0].lon));
      else setCepStatus("Endereço preenchido. Marque o ponto do imóvel no mapa.");
    } catch {
      setCepStatus("Não foi possível buscar o CEP agora.");
    }
  }

  const p = property;

  return (
    <form ref={formRef} action={action} className="mx-auto w-full max-w-4xl space-y-4 p-4">
      {p && <input type="hidden" name="id" value={p.id} />}
      <input type="hidden" name="photos" value={JSON.stringify(photos)} />

      <Section title={`1. Fotos (${photos.length})`}>
        <p className="text-xs text-slate-500">
          Comece pelas fotos: elas já vão subindo enquanto você preenche o resto. Toque em “Usar como capa” na foto que deve abrir o anúncio. Envie pelo menos 5 fotos na
          horizontal para os anúncios ficarem bons no Facebook e nos portais. Dá para escolher várias de uma vez, da galeria ou da câmera.
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {photos.map((photo, i) => (
            <div key={photo.path} className="group relative overflow-hidden rounded-lg ring-1 ring-slate-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt={`Foto ${i + 1}`} className="aspect-[4/3] w-full object-cover" />
              {i === 0 ? (
                <span className="absolute left-1 top-1 rounded bg-emerald-600 px-1.5 py-0.5 text-xs font-medium text-white">
                  ★ Capa
                </span>
              ) : (
                <button
                  type="button"
                  className="absolute left-1 top-1 rounded bg-white/90 px-1.5 py-0.5 text-xs font-medium text-slate-800 shadow hover:bg-white"
                  onClick={() => makeCover(i)}
                >
                  ☆ Usar como capa
                </button>
              )}
              <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/50 p-1">
                <div className="flex gap-1">
                  <button type="button" className="rounded bg-white/90 px-2 text-xs" onClick={() => movePhoto(i, -1)} aria-label="Mover para trás">
                    ←
                  </button>
                  <button type="button" className="rounded bg-white/90 px-2 text-xs" onClick={() => movePhoto(i, 1)} aria-label="Mover para frente">
                    →
                  </button>
                </div>
                <button type="button" className="rounded bg-white/90 px-2 text-xs text-red-600" onClick={() => removePhoto(i)}>
                  Remover
                </button>
              </div>
            </div>
          ))}
          <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-sm text-slate-500 hover:bg-slate-50">
            <span className="text-2xl">+</span>
            {uploading > 0 ? `Enviando ${uploading}...` : "Adicionar fotos"}
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        </div>
        {uploadError && <p className="text-sm text-red-600">{uploadError}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Vídeo (link do YouTube, opcional)">
            <input className="input" name="video_url" defaultValue={p?.video_url ?? ""} />
          </Field>
          <Field label="Tour virtual 360° (link https, opcional)">
            <input className="input" name="virtual_tour_url" defaultValue={p?.virtual_tour_url ?? ""} />
          </Field>
        </div>
      </Section>

      <Section title="Anúncio">
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Finalidade">
            <select
              className="input"
              name="purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value as typeof purpose)}
            >
              {Object.entries(PROPERTY_PURPOSE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tipo de imóvel">
            <select
              className="input"
              name="type"
              value={type}
              onChange={(e) => {
                const t = e.target.value;
                setType(t);
                const u = VRSYNC_TYPES[t]?.usage;
                if (u === "C") setUsage("comercial");
                else if (u === "R" && usage === "comercial") setUsage("residencial");
              }}
            >
              {PROPERTY_TYPE_GROUPS.map((g) => (
                <optgroup key={g.title} label={g.title}>
                  {g.types.map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
          <Field label="Uso">
            <select className="input" name="usage" value={usage} onChange={(e) => setUsage(e.target.value)}>
              {Object.entries(USAGE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Situação">
            <select className="input" name="status" defaultValue={p?.status ?? "rascunho"}>
              {Object.entries(PROPERTY_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
          <Field label="Título do anúncio *">
            <input
              className="input"
              name="title"
              required
              maxLength={100}
              defaultValue={p?.title}
              minLength={10}
              placeholder="Ex.: Apartamento 3 quartos com varanda gourmet no Centro"
            />
          </Field>
          <Field label="Código">
            <input className="input" name="code" defaultValue={p?.code} placeholder="Automático" />
          </Field>
        </div>
        <Field label="Descrição">
          <textarea
            className="input"
            name="description"
            rows={6}
            maxLength={3000}
            defaultValue={p?.description ?? ""}
            placeholder="Destaque localização, acabamento, diferenciais e condições de pagamento."
          />
          <p className="mt-1 text-xs text-slate-500">Os portais pedem entre 50 e 3.000 letras, sem links nem telefone.</p>
        </Field>
      </Section>

      <Section title="Valores">
        <div className="grid gap-3 sm:grid-cols-4">
          {purpose !== "locacao" && (
            <Field label="Preço de venda (R$)">
              <input className="input" name="sale_price" inputMode="decimal" defaultValue={moneyValue(p?.sale_price)} />
            </Field>
          )}
          {purpose !== "venda" && (
            <Field label="Aluguel mensal (R$)">
              <input className="input" name="rent_price" inputMode="decimal" defaultValue={moneyValue(p?.rent_price)} />
            </Field>
          )}
          <Field label="Condomínio (R$/mês)">
            <input className="input" name="condo_fee" inputMode="decimal" defaultValue={moneyValue(p?.condo_fee)} />
          </Field>
          <Field label="IPTU (R$/ano)">
            <input className="input" name="iptu" inputMode="decimal" defaultValue={moneyValue(p?.iptu)} />
          </Field>
        </div>
        {purpose !== "locacao" && (
          <div className="grid gap-3 sm:grid-cols-4">
            <Field label="Aceita financiamento">
              <TriSelect name="accepts_financing" value={p?.accepts_financing} />
            </Field>
            <Field label="Aceita permuta">
              <TriSelect name="accepts_exchange" value={p?.accepts_exchange} />
            </Field>
          </div>
        )}
        {purpose !== "venda" && (
          <div>
            <p className="label">Garantias aceitas na locação</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {Object.entries(RENT_GUARANTEES).map(([k, g]) => (
                <label key={k} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="rent_guarantees" value={k} defaultChecked={p?.rent_guarantees?.includes(k)} />
                  {g.label}
                </label>
              ))}
            </div>
          </div>
        )}
      </Section>

      <Section title="Características">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
          <Field label={isLand ? "Área construída (m²)" : "Área útil (m²)"}>
            <input className="input" name="area_useful" inputMode="decimal" defaultValue={p?.area_useful ?? ""} />
          </Field>
          <Field label={isLand ? "Área do terreno (m²)" : "Área total (m²)"}>
            <input className="input" name="area_total" inputMode="decimal" defaultValue={p?.area_total ?? ""} />
          </Field>
          <Field label="Quartos">
            <input className="input" name="bedrooms" type="number" min={0} defaultValue={p?.bedrooms ?? ""} />
          </Field>
          <Field label="Suítes">
            <input className="input" name="suites" type="number" min={0} defaultValue={p?.suites ?? ""} />
          </Field>
          <Field label="Banheiros">
            <input className="input" name="bathrooms" type="number" min={0} defaultValue={p?.bathrooms ?? ""} />
          </Field>
          <Field label="Vagas">
            <input className="input" name="parking" type="number" min={0} defaultValue={p?.parking ?? ""} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
          {HAS_FLOOR.has(type) && (
            <>
              <Field label="Andar do imóvel">
                <input className="input" name="unit_floor" type="number" min={0} defaultValue={p?.unit_floor ?? ""} />
              </Field>
              <Field label="Andares do prédio">
                <input className="input" name="building_floors" type="number" min={1} defaultValue={p?.building_floors ?? ""} />
              </Field>
            </>
          )}
          <Field label="Ano de construção">
            <input className="input" name="year_built" type="number" min={1800} max={2100} defaultValue={p?.year_built ?? ""} />
          </Field>
        </div>
      </Section>

      <Section title="Itens do imóvel e do condomínio">
        <p className="text-xs text-slate-500">Os itens marcados aparecem no site e são enviados aos portais com o nome que cada um usa.</p>
        {FEATURE_GROUPS.map((g) => (
          <details key={g.title} open={g.title !== "Terreno e área rural" || isLand} className="rounded-lg bg-slate-50 p-3">
            <summary className="cursor-pointer text-sm font-medium">{g.title}</summary>
            <div className="grid grid-cols-2 gap-2 pt-3 sm:grid-cols-3 lg:grid-cols-4">
              {g.items.map(([f]) => (
                <label key={f} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="features" value={f} defaultChecked={p?.features.includes(f)} />
                  {f}
                </label>
              ))}
            </div>
          </details>
        ))}
      </Section>

      <Section title="Localização">
        <AddressSearch onSelect={(a) => fillAddress(a, true)} />
        <div className="grid gap-3 sm:grid-cols-6">
          <Field label="CEP" className="sm:col-span-2">
            <input
              className="input"
              name="zip"
              inputMode="numeric"
              defaultValue={p?.zip ?? ""}
              onBlur={(e) => lookupCep(e.target.value)}
            />
            {cepStatus && <p className="mt-1 text-xs text-slate-500">{cepStatus}</p>}
          </Field>
          <Field label="Rua" className="sm:col-span-3">
            <input className="input" name="street" defaultValue={p?.street ?? ""} />
          </Field>
          <Field label="Número">
            <input className="input" name="number" defaultValue={p?.number ?? ""} />
          </Field>
          <Field label="Complemento" className="sm:col-span-2">
            <input className="input" name="complement" defaultValue={p?.complement ?? ""} />
          </Field>
          <Field label="Bairro" className="sm:col-span-2">
            <input className="input" name="neighborhood" defaultValue={p?.neighborhood ?? ""} />
          </Field>
          <Field label="Cidade">
            <input className="input" name="city" defaultValue={p?.city ?? ""} />
          </Field>
          <Field label="UF">
            <input className="input" name="state" maxLength={2} defaultValue={p?.state ?? ""} />
          </Field>
          <Field label="Latitude" className="sm:col-span-3">
            <input className="input" name="latitude" inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} />
          </Field>
          <Field label="Longitude" className="sm:col-span-3">
            <input className="input" name="longitude" inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} />
          </Field>
        </div>
        <LocationMap
          lat={lat !== "" && Number.isFinite(Number(lat)) ? Number(lat) : null}
          lng={lng !== "" && Number.isFinite(Number(lng)) ? Number(lng) : null}
          onMove={setCoords}
        />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="show_address" defaultChecked={p?.show_address ?? false} />
          Mostrar rua e número na página pública (se desmarcado, mostra só bairro e cidade)
        </label>
      </Section>

      <Section title="Proprietário (só a equipe vê)">
        <OwnerPicker initial={owner} draft={ownerDraft} />
        <Field label="Observações internas sobre este imóvel">
          <textarea className="input" name="owner_notes" rows={2} defaultValue={p?.owner_notes ?? ""} />
        </Field>
      </Section>

      <Section title="Documentação e captação (só a equipe vê)">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Matrícula">
            <input className="input" name="registry_number" defaultValue={p?.registry_number ?? ""} />
          </Field>
          <Field label="Cartório">
            <input className="input" name="registry_office" defaultValue={p?.registry_office ?? ""} />
          </Field>
          <Field label="Inscrição do IPTU">
            <input className="input" name="iptu_number" defaultValue={p?.iptu_number ?? ""} />
          </Field>
          <Field label="Autorização válida até">
            <input className="input" name="authorization_until" type="date" defaultValue={p?.authorization_until ?? ""} />
          </Field>
          <Field label="Comissão (%)">
            <input className="input" name="commission_pct" inputMode="decimal" defaultValue={p?.commission_pct ?? ""} />
          </Field>
          <Field label="Onde estão as chaves">
            <input className="input" name="keys_location" defaultValue={p?.keys_location ?? ""} placeholder="Ex.: com o porteiro" />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="exclusive" defaultChecked={p?.exclusive ?? false} />
          Captação com exclusividade
        </label>
      </Section>

      <Section title="Divulgação">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="publish_meta" defaultChecked={p?.publish_meta ?? true} />
          Incluir no catálogo de anúncios do Facebook e Instagram quando estiver ativo
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="publish_portals" defaultChecked={p?.publish_portals ?? true} />
          Enviar para ZAP Imóveis, Viva Real e OLX quando estiver ativo e com a ficha completa
        </label>
      </Section>

      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] lg:bottom-0 -mx-4 flex items-center gap-3 border-t border-slate-200 bg-white/95 px-4 py-3">
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        <button className="btn ml-auto" disabled={pending || uploading > 0}>
          {pending ? "Salvando..." : "Salvar imóvel"}
        </button>
      </div>
    </form>
  );
}
