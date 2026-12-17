"use client";

import { useCallback, useEffect, useState } from "react";

export default function Gallery({ photos, title }: { photos: { url: string }[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const count = photos.length;
  const go = useCallback((d: number) => setOpen((i) => (i == null ? i : (i + d + count) % count)), [count]);

  useEffect(() => {
    if (open == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, go]);

  if (count === 0) return null;
  const grid = photos.slice(0, 5);

  return (
    <>
      {/* Celular: carrossel deslizável */}
      <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto sm:hidden">
        {photos.map((ph, i) => (
          <button key={ph.url} type="button" onClick={() => setOpen(i)} className="w-[88vw] shrink-0 snap-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ph.url} alt={`${title} - foto ${i + 1}`} loading={i < 2 ? "eager" : "lazy"} className="aspect-[4/3] w-full object-cover" />
          </button>
        ))}
      </div>

      {/* Computador: mosaico */}
      <div className="relative hidden h-[460px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-2xl sm:grid">
        {grid.map((ph, i) => (
          <button
            key={ph.url}
            type="button"
            onClick={() => setOpen(i)}
            className={`group overflow-hidden ${i === 0 ? "col-span-2 row-span-2" : ""} ${grid.length === 1 ? "col-span-4" : ""}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ph.url} alt={`${title} - foto ${i + 1}`} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
          </button>
        ))}
        <button
          type="button"
          onClick={() => setOpen(0)}
          className="absolute bottom-4 right-4 rounded-lg bg-white/95 px-3 py-2 text-sm font-medium text-brand-900 shadow"
        >
          Ver as {count} fotos
        </button>
      </div>

      {open != null && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/95 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]" role="dialog" aria-modal>
          <div className="flex items-center justify-between p-3 text-sm text-white">
            <span>
              {open + 1} / {count}
            </span>
            <button type="button" onClick={() => setOpen(null)} className="rounded px-3 py-1 hover:bg-white/10">
              Fechar ✕
            </button>
          </div>
          <div className="relative flex flex-1 items-center justify-center px-2 pb-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photos[open].url} alt={`${title} - foto ${open + 1}`} className="max-h-full max-w-full object-contain" />
            {count > 1 && (
              <>
                <button type="button" onClick={() => go(-1)} aria-label="Anterior" className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/15 px-4 py-3 text-2xl text-white hover:bg-white/25">
                  ‹
                </button>
                <button type="button" onClick={() => go(1)} aria-label="Próxima" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/15 px-4 py-3 text-2xl text-white hover:bg-white/25">
                  ›
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
