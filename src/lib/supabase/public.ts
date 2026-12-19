import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/** Cliente sem sessão, para páginas públicas e feeds (só enxerga o que é público). */
export function createPublicClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } },
  );
}

/**
 * Acrescenta a chave secreta do servidor (SUPABASE_RPC_KEY) às funções que recebem dados
 * de fora (leads do site, portais, Meta e WhatsApp). Sem ela o banco recusa a chamada.
 * Só use em código de servidor: a chave nunca pode ir para o navegador.
 */
export function withRpcKey<T extends Record<string, unknown>>(args: T): T & { p_key?: string } {
  const key = process.env.SUPABASE_RPC_KEY;
  return key ? { p_key: key, ...args } : args;
}
