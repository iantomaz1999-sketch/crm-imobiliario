"use client";

import { useActionState, useRef, useState } from "react";
import { saveProperty } from "@/app/actions/properties";
import { createClient } from "@/lib/supabase/client";
import {
  PROPERTY_FEATURES,
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_STATUS_LABELS,
  PROPERTY_TYPES,
  PROPERTY_TYPE_LABELS,
  type Photo,
  type Property,
} from "@/lib/types";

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

export default function PropertyForm({ property }: { property?: Property }) {
  const [state, action, pending] = useActionState(saveProperty, undefined);
  const [photos, setPhotos] = useState<Photo[]>(property?.photos ?? []);
  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [purpose, setPurpose] = useState(property?.purpose ?? "venda");
  const [cepStatus, setCepStatus] = useState<string | null>(null);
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

  function movePhoto(index: number, delta: number) {
    setPhotos((p) => {
      const j = index + delta;
      if (j < 0 || j >= p.length) return p;
      const next = [...p];
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });
  }

  async function lookupCep(value: string) {
    const cep = value.replace(/\D/g, "");
    if (cep.length !== 8 || !formRef.current) return;
    setCepStatus("Buscando CEP...");
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await res.json();
      if (data.erro) {
        setCepStatus("CEP não encontrado.");
        return;
      }
      const f = formRef.current;
      const set = (name: string, v: string) => {
        const el = f.elements.namedItem(name) as HTMLInputElement | null;
        if (el && !el.value) el.value = v ?? "";
      };
      set("street", data.logradouro);
      set("neighborhood", data.bairro);
      set("city", data.localidade);
      set("state", data.uf);
      setCepStatus(null);
      // Coordenadas aproximadas para o mapa (OpenStreetMap)
      const q = [data.logradouro, data.bairro, data.localidade, data.uf, "Brasil"].filter(Boolean).join(", ");
      const geo = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`,
      ).then((r) => r.json());
      if (geo?.[0]) {
        set("latitude", geo[0].lat);
        set("longitude", geo[0].lon);
      }
    } catch {
      setCepStatus("Não foi possível buscar o CEP agora.");
    }
  }

  const p = property;

  return (
    <form ref={formRef} action={action} className="mx-auto w-full max-w-4xl space-y-4 p-4">
      {p && <input type="hidden" name="id" value={p.id} />}
      <input type="hidden" name="photos" value={JSON.stringify(photos)} />

      <Section title="Anúncio">
        <div className="grid gap-3 sm:grid-cols-3">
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
            <select className="input" name="type" defaultValue={p?.type ?? "apartamento"}>
              {PROPERTY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {PROPERTY_TYPE_LABELS[t]}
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
            defaultValue={p?.description ?? ""}
            placeholder="Destaque localização, acabamento, diferenciais e condições de pagamento."
          />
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
      </Section>

      <Section title="Características">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
          <Field label="Área útil (m²)">
            <input className="input" name="area_useful" inputMode="decimal" defaultValue={p?.area_useful ?? ""} />
          </Field>
          <Field label="Área total (m²)">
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
        <div className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-4">
          {PROPERTY_FEATURES.map((f) => (
            <label key={f} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="features" value={f} defaultChecked={p?.features.includes(f)} />
              {f}
            </label>
          ))}
        </div>
      </Section>

      <Section title="Localização">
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
            <input className="input" name="latitude" defaultValue={p?.latitude ?? ""} />
          </Field>
          <Field label="Longitude" className="sm:col-span-3">
            <input className="input" name="longitude" defaultValue={p?.longitude ?? ""} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="show_address" defaultChecked={p?.show_address ?? false} />
          Mostrar rua e número na página pública (se desmarcado, mostra só bairro e cidade)
        </label>
      </Section>

      <Section title={`Fotos (${photos.length})`}>
        <p className="text-xs text-slate-500">
          A primeira foto é a capa. Envie pelo menos 5 fotos na horizontal para os anúncios ficarem bons no Facebook e nos portais.
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {photos.map((photo, i) => (
            <div key={photo.path} className="group relative overflow-hidden rounded-lg ring-1 ring-slate-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt={`Foto ${i + 1}`} className="aspect-[4/3] w-full object-cover" />
              {i === 0 && (
                <span className="absolute left-1 top-1 rounded bg-slate-900/80 px-1.5 py-0.5 text-xs text-white">
                  Capa
                </span>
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
        <Field label="Vídeo (link do YouTube, opcional)">
          <input className="input" name="video_url" defaultValue={p?.video_url ?? ""} />
        </Field>
      </Section>

      <Section title="Proprietário (só a equipe vê)">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nome">
            <input className="input" name="owner_name" defaultValue={p?.owner_name ?? ""} />
          </Field>
          <Field label="Telefone">
            <input className="input" name="owner_phone" defaultValue={p?.owner_phone ?? ""} />
          </Field>
        </div>
        <Field label="Observações internas">
          <textarea className="input" name="owner_notes" rows={2} defaultValue={p?.owner_notes ?? ""} />
        </Field>
      </Section>

      <Section title="Divulgação">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="publish_meta" defaultChecked={p?.publish_meta ?? true} />
          Incluir no catálogo de anúncios do Facebook e Instagram quando estiver ativo
        </label>
      </Section>

      <div className="sticky bottom-0 -mx-4 flex items-center gap-3 border-t border-slate-200 bg-white/95 px-4 py-3">
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        <button className="btn ml-auto" disabled={pending || uploading > 0}>
          {pending ? "Salvando..." : "Salvar imóvel"}
        </button>
      </div>
    </form>
  );
}
