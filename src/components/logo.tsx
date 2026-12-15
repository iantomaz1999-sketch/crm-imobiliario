import { brand } from "@/lib/brand";

/** Logo da marca. Sem arquivo de logo, mostra um monograma com as iniciais. */
export default function Logo({ variant = "dark", compact = false }: { variant?: "dark" | "light"; compact?: boolean }) {
  const src = variant === "light" ? (brand.logoLight ?? brand.logo) : brand.logo;
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={brand.shortName} className={compact ? "h-8 w-auto" : "h-10 w-auto"} />;
  }
  const initials = brand.shortName
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
  const light = variant === "light";
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-lg font-display text-lg font-semibold ${
          light ? "bg-accent-500 text-brand-900" : "bg-brand-700 text-accent-300"
        }`}
      >
        {initials}
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className={`block font-display text-base font-semibold ${light ? "text-white" : "text-brand-900"}`}>
            {brand.shortName}
          </span>
          <span className={`block text-[11px] uppercase tracking-wider ${light ? "text-accent-300" : "text-accent-700"}`}>
            {brand.tagline}
          </span>
        </span>
      )}
    </span>
  );
}
