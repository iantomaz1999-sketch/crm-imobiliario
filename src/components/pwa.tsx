"use client";

import { useEffect, useState } from "react";
import { useOffline } from "next/offline";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Registra o service worker (só em produção, para não atrapalhar o `next dev`). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}

/** Aviso fixo no topo quando a internet cai. */
export function OfflineBanner() {
  const offline = useOffline();
  if (!offline) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-50 bg-accent-500 px-4 pb-1.5 pt-[calc(env(safe-area-inset-top)+0.375rem)] text-center text-xs font-semibold text-brand-900 print:hidden"
    >
      Sem internet. Assim que a conexão voltar, o CRM continua de onde parou.
    </div>
  );
}

/**
 * Botão "Instalar app". No Android e no computador (Chrome/Edge) abre o pedido de instalação;
 * no iPhone mostra o passo a passo, porque o Safari não tem esse pedido.
 */
export function InstallButton({ className = "", tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(true);
  const [isIOS, setIsIOS] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- depende do navegador, só existe no cliente
    setInstalled(standalone);
    setIsIOS(/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed || (!event && !isIOS)) return null;

  const btn =
    tone === "dark"
      ? "w-full rounded-lg border border-accent-500/40 px-3 py-2 text-left text-sm text-accent-300 hover:bg-white/5"
      : "w-full px-4 py-3 text-left text-sm font-semibold text-accent-700 hover:bg-slate-50";

  return (
    <div className={className}>
      <button
        type="button"
        className={btn}
        onClick={async () => {
          if (event) {
            await event.prompt();
            await event.userChoice;
            setEvent(null);
          } else {
            setShowHelp((v) => !v);
          }
        }}
      >
        ⤓ Instalar app no {isIOS ? "iPhone" : "aparelho"}
      </button>
      {showHelp && (
        <p className={`px-3 pb-3 pt-1 text-xs leading-relaxed ${tone === "dark" ? "text-brand-200" : "text-slate-600"}`}>
          No Safari, toque em <b>Compartilhar</b> (o quadrado com a seta para cima) e depois em{" "}
          <b>Adicionar à Tela de Início</b>.
        </p>
      )}
    </div>
  );
}
