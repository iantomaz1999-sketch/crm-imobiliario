import { requireUser } from "@/lib/supabase/server";

export default async function IntegrationsPage() {
  const { supabase } = await requireUser();
  const { count } = await supabase
    .from("properties")
    .select("id", { count: "exact", head: true })
    .in("status", ["ativo", "reservado"])
    .eq("publish_meta", true);
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const feed = `${base}/feed/meta.xml`;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <h1 className="text-lg font-semibold">Integrações</h1>

      <section className="space-y-3 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
        <h2 className="font-semibold">Catálogo de imóveis da Meta (Facebook e Instagram)</h2>
        <p className="text-slate-600">
          Este link lista automaticamente seus imóveis ativos ({count ?? 0} hoje) no formato que a Meta exige. Cadastre-o
          uma vez e a Meta atualiza o catálogo sozinha todo dia.
        </p>
        <p className="break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs">{feed}</p>
        <ol className="list-decimal space-y-1 pl-5 text-slate-700">
          <li>
            Abra o{" "}
            <a className="text-blue-700 underline" href="https://business.facebook.com/commerce" target="_blank" rel="noreferrer">
              Gerenciador de Comércio
            </a>{" "}
            e crie um catálogo do tipo <strong>Imóveis</strong> (Home listings).
          </li>
          <li>Em <strong>Fontes de dados</strong>, escolha <strong>Feed de dados &gt; Feed programado</strong>.</li>
          <li>Cole o link acima e escolha atualização <strong>diária</strong>.</li>
          <li>Com o catálogo pronto, crie campanhas de <strong>Anúncios de catálogo Advantage+</strong> no Gerenciador de Anúncios.</li>
        </ol>
      </section>

      <section className="space-y-2 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
        <h2 className="font-semibold">Marketplace do Facebook</h2>
        <p className="text-slate-600">
          A Meta não libera publicação automática no Marketplace para corretores no Brasil. Em cada imóvel, use o botão{" "}
          <strong>Publicar no Marketplace</strong>: ele reúne fotos, título, preço e descrição prontos para colar.
        </p>
      </section>

      <section className="space-y-2 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
        <h2 className="font-semibold">Loft CRM</h2>
        <p className="text-slate-600">Em breve: sincronização de leads e imóveis com a Loft.</p>
      </section>
    </div>
  );
}
