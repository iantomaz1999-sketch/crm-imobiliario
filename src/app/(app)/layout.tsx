import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { signOut } from "@/app/actions/auth";
import type { Funnel } from "@/lib/types";

// Telas logadas dependem da sessão do usuário, então são sempre renderizadas por requisição.
export const instant = false;

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { supabase } = await requireUser();
  const { data: funnels } = await supabase
    .from("funnels")
    .select("id, name")
    .eq("archived", false)
    .order("position")
    .returns<Pick<Funnel, "id" | "name">[]>();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="flex items-center gap-3 overflow-x-auto px-4 py-2 text-sm">
          <Link href="/" className="shrink-0 font-semibold">CRM</Link>
          <nav className="flex shrink-0 gap-1">
            {funnels?.map((f) => (
              <Link
                key={f.id}
                href={`/funis/${f.id}`}
                className="rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100"
              >
                {f.name}
              </Link>
            ))}
            <Link href="/imoveis" className="rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100">
              Imóveis
            </Link>
            <Link href="/tarefas" className="rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100">
              Tarefas
            </Link>
            <Link
              href="/configuracoes/funis"
              className="rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100"
            >
              Configurar funis
            </Link>
            <Link
              href="/configuracoes/integracoes"
              className="rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100"
            >
              Integrações
            </Link>
          </nav>
          <form action={signOut} className="ml-auto shrink-0">
            <button className="text-slate-500 hover:text-slate-900">Sair</button>
          </form>
        </div>
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
