import Link from "next/link";
import Logo from "@/components/logo";
import AppNav from "@/components/app-nav";
import { InstallButton } from "@/components/pwa";
import { requireUser } from "@/lib/supabase/server";
import { signOut } from "@/app/actions/auth";
import type { Funnel } from "@/lib/types";

// Telas logadas dependem da sessão do usuário, então são sempre renderizadas por requisição.
export const instant = false;

const ITEMS = [
  { href: "/imoveis", label: "Imóveis", icon: "⌂" },
  { href: "/agenda", label: "Agenda de visitas", icon: "◷" },
  { href: "/negocios", label: "Negócios e metas", icon: "$" },
  { href: "/avaliacoes", label: "Avaliações (PTAM)", icon: "⚖" },
  { href: "/mercado", label: "Pesquisa de mercado", icon: "▥" },
  { href: "/tarefas", label: "Tarefas", icon: "✓" },
  { href: "/captacao", label: "Captação e exclusividade", icon: "⚑" },
  { href: "/relatorios", label: "Origem dos leads", icon: "▤" },
  { href: "/calculadora", label: "Calculadora de financiamento", icon: "%" },
  { href: "/configuracoes/funis", label: "Configurar funis", icon: "⚙" },
  { href: "/configuracoes/mensagens", label: "Mensagens prontas", icon: "✉" },
  { href: "/configuracoes/integracoes", label: "Integrações", icon: "⇄" },
];

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { supabase, user } = await requireUser();
  const [{ data: funnels }, { data: profile }] = await Promise.all([
    supabase
      .from("funnels")
      .select("id, name")
      .eq("archived", false)
      .order("position")
      .returns<Pick<Funnel, "id" | "name">[]>(),
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle<{ full_name: string | null }>(),
  ]);

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 print:!hidden shrink-0 flex-col gap-6 bg-brand-900 p-4 lg:flex">
        <Link href="/" className="flex justify-center px-2 pt-1">
          <Logo variant="light" layout="full" className="h-28 w-auto" />
        </Link>
        <AppNav part="side" funnels={funnels ?? []} items={ITEMS} />
        <div className="space-y-2 border-t border-brand-800 pt-4 text-sm">
          <InstallButton />
          <Link href="/vitrine" target="_blank" className="block rounded-lg px-3 py-2 text-brand-100 hover:bg-white/5">
            ↗ Ver meu portal
          </Link>
          <div className="flex items-center gap-2 px-3">
            <span className="truncate text-brand-200">{profile?.full_name ?? user.email}</span>
            <form action={signOut} className="ml-auto">
              <button className="text-brand-300 hover:text-white">Sair</button>
            </form>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 print:hidden border-b border-brand-800 bg-brand-900 px-4 pb-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] lg:hidden">
          <Link href="/">
            <Logo variant="light" compact />
          </Link>
          <Link href="/vitrine" target="_blank" className="ml-auto text-xs text-brand-100">
            Portal ↗
          </Link>
          <form action={signOut}>
            <button className="text-xs text-brand-300">Sair</button>
          </form>
        </header>
        <main className="flex flex-1 flex-col pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0 print:pb-0">{children}</main>
        <div className="print:hidden">
          <AppNav part="bottom" funnels={funnels ?? []} />
        </div>
      </div>
    </div>
  );
}
