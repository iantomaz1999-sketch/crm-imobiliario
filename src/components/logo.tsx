import { brand } from "@/lib/brand";

/**
 * Logo da marca.
 * - "full": logo completa (nome, faixa dourada e CRECI). Para rodapé, login e menu lateral.
 * - "inline": desenho + nome em linha. Para cabeçalhos, onde a logo completa ficaria pequena demais.
 */
export default function Logo({
  variant = "dark",
  layout = "inline",
  compact = false,
  className = "",
}: {
  variant?: "dark" | "light";
  layout?: "full" | "inline";
  compact?: boolean;
  className?: string;
}) {
  const light = variant === "light";
  if (layout === "full") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={light ? brand.logoLight : brand.logo}
        alt={`${brand.shortName} · ${brand.tagline} · ${brand.creci}`}
        className={className || "h-24 w-auto"}
      />
    );
  }
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={brand.icon} alt="" className={compact ? "h-8 w-8" : "h-10 w-10"} />
      {!compact && (
        <span className="leading-tight">
          <span className={`block text-lg font-semibold tracking-tight ${light ? "text-white" : "text-brand-900"}`}>
            {brand.shortName}
          </span>
          <span className="block text-[10px] font-medium uppercase tracking-[0.2em] text-accent-600">{brand.tagline}</span>
        </span>
      )}
    </span>
  );
}
