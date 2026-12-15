import { requireUser } from "@/lib/supabase/server";
import Calculator from "./calculator";

export default async function CalculatorPage({ searchParams }: PageProps<"/calculadora">) {
  const { supabase } = await requireUser();
  const sp = await searchParams;
  const id = typeof sp.imovel === "string" ? sp.imovel : null;
  let price: number | null = null;
  let title: string | null = null;
  if (id) {
    const { data } = await supabase
      .from("properties")
      .select("code, title, sale_price")
      .eq("id", id)
      .maybeSingle<{ code: string; title: string; sale_price: number | null }>();
    if (data) {
      price = data.sale_price;
      title = `${data.code} · ${data.title}`;
    }
  }
  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 p-4">
      <div>
        <h1 className="text-lg font-semibold">Calculadora de financiamento</h1>
        {title && <p className="text-sm text-slate-600">{title}</p>}
      </div>
      <Calculator initialPrice={price} title={title} />
    </div>
  );
}
