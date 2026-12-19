-- Rode só depois que a versão do site que manda a chave (SUPABASE_RPC_KEY) estiver no ar.
-- Tira do público as versões antigas, sem chave, das funções de entrada de dados.
revoke execute on function public.capture_lead(text, text, text, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.whatsapp_receive(text, text, text, text, text, timestamptz) from public, anon, authenticated;
revoke execute on function public.whatsapp_status(text, text) from public, anon, authenticated;
revoke execute on function public.meta_lead_receive(text, text, text, text, text, text, text, text, text, text, text, text, timestamptz) from public, anon, authenticated;
