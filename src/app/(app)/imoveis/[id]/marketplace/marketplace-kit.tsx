"use client";

import { useState } from "react";

function CopyField({ label, value, multiline = false }: { label: string; value: string; multiline?: boolean }) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  return (
    <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
      <div className="mb-1 flex items-center gap-2">
        <span className="text-xs font-medium text-slate-600">{label}</span>
        <button
          type="button"
          className="btn-ghost ml-auto px-2 py-1 text-xs"
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? "Copiado!" : "Copiar"}
        </button>
      </div>
      {multiline ? (
        <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap font-sans text-sm">{value}</pre>
      ) : (
        <p className="text-sm">{value}</p>
      )}
    </div>
  );
}

export default function MarketplaceKit({
  title,
  price,
  text,
  photos,
  details,
}: {
  title: string;
  price: string;
  text: string;
  photos: { url: string; downloadUrl: string }[];
  details: Record<string, string>;
}) {
  const [downloading, setDownloading] = useState(false);

  async function downloadAll() {
    setDownloading(true);
    for (const ph of photos) {
      const a = document.createElement("a");
      a.href = ph.downloadUrl;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      // pequena pausa para o navegador não bloquear vários downloads seguidos
      await new Promise((r) => setTimeout(r, 400));
    }
    setDownloading(false);
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
        <div className="mb-2 flex items-center gap-2">
          <span className="text-xs font-medium text-slate-600">Fotos ({photos.length})</span>
          <button type="button" className="btn ml-auto px-2 py-1 text-xs" onClick={downloadAll} disabled={downloading || photos.length === 0}>
            {downloading ? "Baixando..." : "Baixar todas"}
          </button>
        </div>
        {photos.length === 0 ? (
          <p className="text-sm text-slate-500">Este imóvel ainda não tem fotos.</p>
        ) : (
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {photos.map((ph, i) => (
              <a key={ph.url} href={ph.downloadUrl} title={`Baixar foto ${i + 1}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ph.url} alt={`Foto ${i + 1}`} className="aspect-square w-full rounded object-cover" />
              </a>
            ))}
          </div>
        )}
      </div>

      <a
        href="https://www.facebook.com/marketplace/create/rental"
        target="_blank"
        rel="noreferrer"
        className="flex w-full items-center justify-center rounded-lg bg-blue-600 px-4 py-3 font-medium text-white hover:bg-blue-700"
      >
        Abrir o Marketplace
      </a>

      <CopyField label="Título" value={title} />
      <CopyField label="Preço (só números)" value={price} />
      {Object.entries(details).map(([k, v]) => (
        <CopyField key={k} label={k} value={v} />
      ))}
      <CopyField label="Descrição" value={text} multiline />
    </div>
  );
}
