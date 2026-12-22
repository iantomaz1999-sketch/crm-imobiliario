import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import NewFunnelForm from "@/components/new-funnel-form";
import type { Funnel } from "@/lib/types";

/**
 * A configuração dos funis fica dentro da tela do funil (botão "Configurar funil").
 * Este endereço leva para lá; só mostra algo quando ainda não existe nenhum funil.
 */
export default async function FunnelsSettingsPage() {
  const { supabase } = await requireUser();
  const { data: funnels, error } = await supabase
    .from("funnels")
    .select("id, archived")
    .order("position")
    .returns<Pick<Funnel, "id" | "archived">[]>();
  if (error) throw new Error(error.message);
  const target = funnels?.find((f) => !f.archived) ?? funnels?.[0];
  if (target) redirect(`/funis/${target.id}?config=funis`);

  return (
    <div className="mx-auto w-full max-w-xl space-y-4 p-4">
      <h1 className="text-lg font-semibold">Crie o primeiro funil</h1>
      <NewFunnelForm />
    </div>
  );
}
