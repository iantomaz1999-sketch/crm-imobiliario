import Link from "next/link";
import PropertyForm from "../property-form";

export default function NewPropertyPage() {
  return (
    <div>
      <div className="mx-auto max-w-4xl px-4 pt-4">
        <Link href="/imoveis" className="text-sm text-slate-500 hover:underline">← Imóveis</Link>
        <h1 className="text-xl font-semibold">Cadastrar imóvel</h1>
      </div>
      <PropertyForm />
    </div>
  );
}
