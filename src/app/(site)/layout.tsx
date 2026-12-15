import Link from "next/link";
import Logo from "@/components/logo";
import { brand } from "@/lib/brand";
import { whatsappLink } from "@/lib/format";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  const wa = brand.whatsapp ? whatsappLink(brand.whatsapp, "Olá! Vim pelo site e gostaria de mais informações.") : null;
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-2">
          <Link href="/vitrine" aria-label="Início">
            <Logo layout="full" className="h-14 w-auto sm:h-16" />
          </Link>
          <nav className="ml-auto hidden items-center gap-1 text-sm font-medium text-slate-700 sm:flex">
            <Link href="/vitrine?finalidade=venda" className="rounded-md px-3 py-2 hover:bg-brand-50 hover:text-brand-700">
              Comprar
            </Link>
            <Link href="/vitrine?finalidade=locacao" className="rounded-md px-3 py-2 hover:bg-brand-50 hover:text-brand-700">
              Alugar
            </Link>
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className="btn-accent ml-2">
                Fale comigo
              </a>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-brand-900 text-sm text-brand-100">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:grid-cols-3">
          <div className="space-y-2">
            <Logo variant="light" layout="full" className="h-24 w-auto" />
          </div>
          <div className="space-y-1">
            <p className="font-semibold text-white">Imóveis</p>
            <Link href="/vitrine?finalidade=venda" className="block hover:text-accent-300">À venda</Link>
            <Link href="/vitrine?finalidade=locacao" className="block hover:text-accent-300">Para alugar</Link>
          </div>
          <div className="space-y-1">
            <p className="font-semibold text-white">Contato</p>
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className="block hover:text-accent-300">
                WhatsApp {brand.whatsapp.replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3")}
              </a>
            )}
            {brand.instagram && (
              <a href={`https://instagram.com/${brand.instagram}`} target="_blank" rel="noreferrer" className="block hover:text-accent-300">
                Instagram @{brand.instagram}
              </a>
            )}
          </div>
        </div>
        <p className="border-t border-brand-800 py-4 text-center text-xs text-brand-300">
          © {brand.shortName} · {brand.creci}
        </p>
      </footer>

      {wa && (
        <a
          href={wa}
          target="_blank"
          rel="noreferrer"
          aria-label="Conversar no WhatsApp"
          className="fixed bottom-4 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-105"
        >
          <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current" aria-hidden>
            <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.04 21.5h-.01a9.45 9.45 0 0 1-4.82-1.32l-.35-.21-3.58.94.96-3.49-.23-.36a9.43 9.43 0 0 1-1.45-5.03c0-5.22 4.25-9.47 9.48-9.47 2.53 0 4.91.99 6.7 2.78a9.42 9.42 0 0 1 2.77 6.7c0 5.22-4.25 9.46-9.47 9.46zm8.06-17.53A11.33 11.33 0 0 0 12.04.63C5.75.63.64 5.74.64 12.02c0 2.01.52 3.97 1.52 5.7L.54 23.6l6.02-1.58a11.36 11.36 0 0 0 5.47 1.4h.01c6.28 0 11.4-5.11 11.4-11.39 0-3.04-1.19-5.9-3.34-8.06z" />
          </svg>
        </a>
      )}
    </div>
  );
}
