"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker as LeafletMarker } from "leaflet";
import "leaflet/dist/leaflet.css";

/** Endereço encontrado na busca (Google Maps ou OpenStreetMap). */
export type FoundAddress = {
  street?: string;
  number?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  zip?: string;
  lat?: number;
  lng?: number;
};

type Suggestion = { id: string; label: string; resolve: () => Promise<FoundAddress> };

const GOOGLE_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

/* ---------------- Google Maps (quando há chave) ---------------- */

/* eslint-disable @typescript-eslint/no-explicit-any */
let googleLoading: Promise<any> | null = null;

function loadGooglePlaces(): Promise<any> {
  if (!GOOGLE_KEY) return Promise.reject(new Error("sem chave"));
  if (googleLoading) return googleLoading;
  googleLoading = new Promise((resolve, reject) => {
    const w = window as any;
    w.__crmGoogleReady = () => w.google.maps.importLibrary("places").then(resolve, reject);
    const s = document.createElement("script");
    s.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_KEY)}` +
      "&v=weekly&loading=async&language=pt-BR&region=BR&callback=__crmGoogleReady";
    s.async = true;
    s.onerror = () => {
      googleLoading = null;
      reject(new Error("Falha ao carregar o Google Maps"));
    };
    document.head.appendChild(s);
  });
  return googleLoading;
}

function fromGoogleComponents(components: any[] = []): FoundAddress {
  const get = (type: string, short = false) => {
    const c = components.find((x) => x.types?.includes(type));
    return c ? (short ? c.shortText : c.longText) : undefined;
  };
  return {
    street: get("route"),
    number: get("street_number"),
    neighborhood: get("sublocality_level_1") ?? get("sublocality") ?? get("neighborhood"),
    city: get("administrative_area_level_2") ?? get("locality"),
    state: get("administrative_area_level_1", true),
    zip: get("postal_code"),
  };
}

async function googleSuggestions(input: string, session: { current: any }): Promise<Suggestion[]> {
  const places = await loadGooglePlaces();
  session.current ??= new places.AutocompleteSessionToken();
  const { suggestions } = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
    input,
    sessionToken: session.current,
    includedRegionCodes: ["br"],
    language: "pt-BR",
  });
  return (suggestions ?? [])
    .filter((s: any) => s.placePrediction)
    .map((s: any) => ({
      id: s.placePrediction.placeId,
      label: s.placePrediction.text.toString(),
      resolve: async () => {
        const place = s.placePrediction.toPlace();
        await place.fetchFields({ fields: ["addressComponents", "location"] });
        session.current = null; // a sessão termina quando um endereço é escolhido
        return {
          ...fromGoogleComponents(place.addressComponents),
          lat: place.location?.lat(),
          lng: place.location?.lng(),
        };
      },
    }));
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/* ---------------- OpenStreetMap (sem chave) ---------------- */

type NominatimResult = {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: Record<string, string>;
};

function fromNominatim(r: NominatimResult): FoundAddress {
  const a = r.address ?? {};
  const uf = a["ISO3166-2-lvl4"]?.replace(/^BR-/, "");
  return {
    street: a.road,
    number: a.house_number,
    neighborhood: a.suburb ?? a.neighbourhood ?? a.quarter ?? a.city_district,
    city: a.city ?? a.town ?? a.village ?? a.municipality,
    state: uf,
    zip: a.postcode,
    lat: Number(r.lat),
    lng: Number(r.lon),
  };
}

/** Busca um endereço em texto livre no OpenStreetMap (gratuito, sem chave). */
export async function geocodeText(q: string, limit = 1): Promise<NominatimResult[]> {
  const url =
    "https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=br" +
    `&accept-language=pt-BR&limit=${limit}&q=${encodeURIComponent(q)}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  return res.json();
}

async function osmSuggestions(input: string): Promise<Suggestion[]> {
  const results = await geocodeText(input, 5);
  return results.map((r) => ({
    id: String(r.place_id),
    label: r.display_name.replace(/, Região .*?(?=, )/g, "").replace(/, Brasil$/, ""),
    resolve: async () => fromNominatim(r),
  }));
}

/* ---------------- Campo de busca ---------------- */

export function AddressSearch({ onSelect }: { onSelect: (a: FoundAddress) => void }) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const session = useRef(null);
  const useGoogle = useRef(Boolean(GOOGLE_KEY));
  const chosen = useRef<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 4 || q === chosen.current) return;
    let alive = true;
    // Espera a pessoa parar de digitar (o OpenStreetMap aceita 1 busca por segundo)
    const t = setTimeout(
      async () => {
        setBusy(true);
        try {
          let list: Suggestion[];
          try {
            list = useGoogle.current ? await googleSuggestions(q, session) : await osmSuggestions(q);
          } catch {
            // Chave inválida ou API desligada: segue com o OpenStreetMap
            useGoogle.current = false;
            list = await osmSuggestions(q);
          }
          if (alive) {
            setItems(list);
            setOpen(true);
            setError(list.length ? null : "Nenhum endereço encontrado. Tente rua, número e cidade.");
          }
        } catch {
          if (alive) setError("Não foi possível buscar agora. Preencha os campos abaixo.");
        } finally {
          if (alive) setBusy(false);
        }
      },
      useGoogle.current ? 300 : 800,
    );
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [query]);

  async function choose(s: Suggestion) {
    setOpen(false);
    setItems([]);
    chosen.current = s.label;
    setQuery(s.label);
    setBusy(true);
    try {
      onSelect(await s.resolve());
      setError(null);
    } catch {
      setError("Não foi possível carregar esse endereço.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative">
      <label className="label">Buscar endereço</label>
      <input
        className="input"
        type="search"
        value={query}
        autoComplete="off"
        placeholder="Digite a rua e o número, ex.: Rua Bernardino de Campos, 980, Rio Preto"
        onChange={(e) => {
          setQuery(e.target.value);
          if (e.target.value.trim().length < 4) {
            setItems([]);
            setOpen(false);
          }
        }}
        onFocus={() => items.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          // Enter escolhe a primeira sugestão em vez de salvar o formulário
          if (e.key === "Enter") {
            e.preventDefault();
            if (items[0]) choose(items[0]);
          }
        }}
      />
      {open && items.length > 0 && (
        <ul className="absolute z-[1000] mt-1 max-h-72 w-full overflow-auto rounded-lg bg-white text-sm shadow-lg ring-1 ring-slate-200">
          {items.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className="block w-full px-3 py-2 text-left hover:bg-slate-50"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(s)}
              >
                {s.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1 text-xs text-slate-500">
        {busy
          ? "Buscando..."
          : error ?? `Ao escolher, rua, bairro, cidade, UF, CEP e o pino no mapa são preenchidos. Busca pelo ${GOOGLE_KEY ? "Google Maps" : "OpenStreetMap"}.`}
      </p>
    </div>
  );
}

/* ---------------- Mapa com pino arrastável ---------------- */

const PIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="42" viewBox="0 0 32 42"><path d="M16 0C7.2 0 0 7.2 0 16c0 12 16 26 16 26s16-14 16-26C32 7.2 24.8 0 16 0z" fill="#dc2626"/><circle cx="16" cy="16" r="6" fill="#fff"/></svg>`;

/** Centro de São José do Rio Preto, usado enquanto o imóvel não tem coordenadas. */
const DEFAULT_CENTER: [number, number] = [-20.8113, -49.3758];

export function LocationMap({
  lat,
  lng,
  onMove,
}: {
  lat: number | null;
  lng: number | null;
  onMove: (lat: number, lng: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const marker = useRef<LeafletMarker | null>(null);
  const onMoveRef = useRef(onMove);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);

  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);

  // Cria o mapa uma vez (o Leaflet só roda no navegador)
  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !box.current || map.current) return;
      const has = lat != null && lng != null;
      const m = L.map(box.current, { scrollWheelZoom: false }).setView(has ? [lat, lng] : DEFAULT_CENTER, has ? 17 : 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      const icon = L.divIcon({ html: PIN_SVG, className: "", iconSize: [32, 42], iconAnchor: [16, 42] });
      const mk = L.marker(has ? [lat, lng] : DEFAULT_CENTER, { draggable: true, icon, opacity: has ? 1 : 0.5 }).addTo(m);
      mk.on("dragend", () => {
        const p = mk.getLatLng();
        mk.setOpacity(1);
        onMoveRef.current(p.lat, p.lng);
      });
      // Clicar no mapa também leva o pino para lá
      m.on("click", (e) => {
        mk.setLatLng(e.latlng).setOpacity(1);
        onMoveRef.current(e.latlng.lat, e.latlng.lng);
      });
      map.current = m;
      marker.current = mk;
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Quando as coordenadas mudam por fora (busca, CEP, campos), move o pino
  useEffect(() => {
    if (lat == null || lng == null || !marker.current || !map.current) return;
    const cur = marker.current.getLatLng();
    if (Math.abs(cur.lat - lat) < 1e-7 && Math.abs(cur.lng - lng) < 1e-7) return;
    marker.current.setLatLng([lat, lng]).setOpacity(1);
    map.current.setView([lat, lng], Math.max(map.current.getZoom(), 17));
  }, [lat, lng]);

  function useMyLocation() {
    if (!navigator.geolocation) return setGeoMsg("Este aparelho não informa a localização.");
    setGeoMsg("Pegando sua localização...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoMsg(null);
        onMoveRef.current(pos.coords.latitude, pos.coords.longitude);
      },
      () => setGeoMsg("Não foi possível pegar a localização. Verifique a permissão do navegador."),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  const has = lat != null && lng != null;
  return (
    <div className="space-y-2">
      <div ref={box} className="relative z-0 h-72 w-full overflow-hidden rounded-lg ring-1 ring-slate-200" />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
        <span>{has ? "Arraste o pino ou clique no mapa para acertar o ponto exato." : "Busque o endereço ou clique no mapa para marcar o imóvel."}</span>
        <button type="button" className="text-slate-700 underline" onClick={useMyLocation}>
          Estou no imóvel: usar minha localização
        </button>
        {has && (
          <a className="text-slate-700 underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${lat},${lng}`}>
            Conferir no Google Maps
          </a>
        )}
      </div>
      {geoMsg && <p className="text-xs text-slate-500">{geoMsg}</p>}
    </div>
  );
}
