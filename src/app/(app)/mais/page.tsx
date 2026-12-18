import Link from "next/link";
import { InstallButton } from "@/components/pwa";

const LINKS = [
  { href: "/negocios", label: "Negócios, comissões e metas" },
  { href: "/avaliacoes", label: "Avaliações (PTAM e laudos)" },
  { href: "/mercado", label: "Pesquisa de mercado (anúncios)" },
  { href: "/tarefas", label: "Tarefas" },
  { href: "/agenda", label: "Agenda de visitas" },
  { href: "/configuracoes/agenda", label: "Agenda do iPhone (sincronizar)" },
  { href: "/captacao", label: "Captação e exclusividade" },
  { href: "/relatorios", label: "Origem dos leads por portal" },
  { href: "/calculadora", label: "Calculadora de financiamento" },
  { href: "/imoveis/ficha-em-branco", label: "Ficha de imóvel em branco" },
  { href: "/configuracoes/mensagens", label: "Mensagens prontas de WhatsApp" },
  { href: "/configuracoes/funis", label: "Configurar funis e follow-up" },
  { href: "/configuracoes/avaliador", label: "Dados do avaliador (PTAM)" },
  { href: "/configuracoes/integracoes", label: "Integrações (Meta, portais, captação de leads)" },
  { href: "/vitrine", label: "Ver meu portal ↗" },
];

export default function MorePage() {
  return (
    <div className="mx-auto w-full max-w-md space-y-2 p-4">
      <h1 className="text-lg font-semibold">Mais</h1>
      <InstallButton tone="light" className="rounded-xl bg-white ring-1 ring-slate-200" />
      <ul className="divide-y divide-slate-100 rounded-xl bg-white ring-1 ring-slate-200">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="block px-4 py-3 text-sm hover:bg-slate-50">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
