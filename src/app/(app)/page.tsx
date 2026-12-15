import { redirect } from "next/navigation";
import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";

export default async function Home() {
  const { supabase } = await requireUser();
  const { data: funnel } = await supabase
    .from("funnels")
    .select("id")
    .eq("archived", false)
    .order("position")
    .limit(1)
    .maybeSingle();
  if (funnel) redirect(`/funis/${funnel.id}`);
  return (
    <div className="p-6">
      <p className="mb-4 text-slate-600">Você ainda não tem funis.</p>
      <Link className="btn" href="/configuracoes/funis">Criar o primeiro funil</Link>
    </div>
  );
}
