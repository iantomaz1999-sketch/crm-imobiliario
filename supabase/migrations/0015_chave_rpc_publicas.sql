-- Fecha as funções que recebem dados de fora (WhatsApp, leads do site, OLX e Meta).
-- Antes, qualquer pessoa com a chave pública do site podia chamá-las direto e criar
-- leads ou mensagens falsas. Agora elas exigem uma chave secreta (p_key) que só o
-- servidor da Vercel conhece (variável SUPABASE_RPC_KEY).
--
-- Para gravar a chave (rode uma vez, trocando o texto):
--   insert into private.settings (name, value) values ('rpc_key', 'COLE-A-CHAVE-AQUI')
--   on conflict (name) do update set value = excluded.value;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.settings (
  name text primary key,
  value text not null
);
revoke all on private.settings from public, anon, authenticated;

create or replace function private.require_rpc_key(p_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected text;
begin
  select value into expected from private.settings where name = 'rpc_key';
  if expected is null or p_key is null or p_key <> expected then
    raise exception 'acesso negado' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.require_rpc_key(text) from public, anon, authenticated;

create or replace function public.capture_lead(
  p_key text, p_name text, p_phone text, p_email text, p_message text, p_source text,
  p_property_code text, p_transaction text, p_external_id text
)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  perform private.require_rpc_key(p_key);
  return public.capture_lead(p_name, p_phone, p_email, p_message, p_source, p_property_code, p_transaction, p_external_id);
end;
$$;

create or replace function public.whatsapp_receive(
  p_key text, p_wa_id text, p_name text, p_wa_message_id text, p_body text, p_type text, p_sent_at timestamptz
)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  perform private.require_rpc_key(p_key);
  return public.whatsapp_receive(p_wa_id, p_name, p_wa_message_id, p_body, p_type, p_sent_at);
end;
$$;

create or replace function public.whatsapp_status(p_key text, p_wa_message_id text, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform private.require_rpc_key(p_key);
  perform public.whatsapp_status(p_wa_message_id, p_status);
end;
$$;

create or replace function public.meta_lead_receive(
  p_key text, p_leadgen_id text, p_form_id text, p_form_name text, p_page_id text, p_platform text,
  p_name text, p_phone text, p_email text, p_property_code text, p_answers text,
  p_campaign text, p_ad text, p_created_at timestamptz
)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  perform private.require_rpc_key(p_key);
  return public.meta_lead_receive(p_leadgen_id, p_form_id, p_form_name, p_page_id, p_platform,
    p_name, p_phone, p_email, p_property_code, p_answers, p_campaign, p_ad, p_created_at);
end;
$$;
