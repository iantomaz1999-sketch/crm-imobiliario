import type { MetadataRoute } from "next";
import { brand } from "@/lib/brand";

/** Manifesto do app: permite instalar o CRM no celular e no computador. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: `CRM ${brand.shortName}`,
    short_name: "CRM",
    description: "Funis de atendimento, leads e imóveis",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0b0a09",
    theme_color: "#0b0a09",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Imóveis", url: "/imoveis", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Agenda de visitas", url: "/agenda", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Tarefas", url: "/tarefas", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
