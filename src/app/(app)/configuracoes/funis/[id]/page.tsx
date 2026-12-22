import { redirect } from "next/navigation";

/** Endereço antigo: os ajustes agora abrem dentro da tela do funil. */
export default async function FunnelEditPage({ params }: PageProps<"/configuracoes/funis/[id]">) {
  const { id } = await params;
  redirect(`/funis/${id}?config=funil`);
}
