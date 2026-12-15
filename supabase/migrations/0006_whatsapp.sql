-- Conversas do WhatsApp (API oficial da Meta), ligadas aos leads
-- Rode depois de 0005_vendas_visitas_negocios.sql. Pode ser rodado de novo sem erro.

create table if not exists public.whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads (id) on delete cascade,
  wa_id text not null,                        -- número do contato no formato do WhatsApp (ex.: 5517981830525)
  direction text not null check (direction in ('in', 'out')),
  body text,
  msg_type text not null default 'text',
  wa_message_id text unique,
  status text,                                -- enviado, entregue, lido, falhou (mensagens enviadas)
  read boolean not null default false,        -- mensagem recebida já vista no CRM
  sent_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists whatsapp_messages_lead_idx on public.whatsapp_messages (lead_id, created_at);
create index if not exists whatsapp_messages_unread_idx on public.whatsapp_messages (read) where direction = 'in' and not read;

alter table public.whatsapp_messages enable row level security;
drop policy if exists "equipe acessa whatsapp" on public.whatsapp_messages;
create policy "equipe acessa whatsapp" on public.whatsapp_messages
  for all to authenticated using (true) with check (true);

-- Recebe uma mensagem do webhook (chamada pelo servidor do site depois de validar a assinatura da Meta).
-- Liga ao lead em aberto com o mesmo telefone ou cria um lead novo no primeiro funil de venda.
create or replace function public.whatsapp_receive(
  p_wa_id text,
  p_name text,
  p_wa_message_id text,
  p_body text,
  p_type text,
  p_sent_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  digits text := regexp_replace(coalesce(p_wa_id, ''), '\D', '', 'g');
  lid uuid;
  fid uuid;
  sid uuid;
  local_phone text;
begin
  if length(digits) < 10 or length(digits) > 15 then
    raise exception 'número inválido';
  end if;
  if p_wa_message_id is not null and exists (select 1 from public.whatsapp_messages where wa_message_id = p_wa_message_id) then
    return null; -- a Meta reenviou a mesma mensagem
  end if;

  -- Lead em aberto com o mesmo final de telefone (o WhatsApp às vezes omite o 9 do celular)
  select l.id into lid
  from public.leads l
  join public.stages s on s.id = l.stage_id
  where s.kind = 'open'
    and length(regexp_replace(coalesce(l.phone, ''), '\D', '', 'g')) >= 8
    and right(regexp_replace(coalesce(l.phone, ''), '\D', '', 'g'), 8) = right(digits, 8)
  order by l.updated_at desc
  limit 1;

  if lid is null then
    select id into fid from public.funnels where segment = 'venda' and not archived order by position limit 1;
    if fid is null then
      select id into fid from public.funnels where not archived order by position limit 1;
    end if;
    select id into sid from public.stages where funnel_id = fid order by position limit 1;
    -- Telefone no formato nacional, com DDD (tira o 55)
    local_phone := case when digits like '55%' and length(digits) >= 12 then substr(digits, 3) else digits end;
    insert into public.leads (funnel_id, stage_id, name, phone, source, created_by)
    values (fid, sid, coalesce(nullif(btrim(p_name), ''), 'Contato do WhatsApp'), local_phone, 'WhatsApp', null)
    returning id into lid;
    insert into public.activities (lead_id, type, content, done, created_by)
    values (lid, 'whatsapp', 'Lead criado a partir de uma mensagem no WhatsApp.', true, null);
  else
    update public.leads set updated_at = now() where id = lid;
  end if;

  insert into public.whatsapp_messages (lead_id, wa_id, direction, body, msg_type, wa_message_id, created_at)
  values (lid, digits, 'in', left(p_body, 4096), coalesce(p_type, 'text'), p_wa_message_id, coalesce(p_sent_at, now()));
  return lid;
end;
$$;
revoke all on function public.whatsapp_receive(text, text, text, text, text, timestamptz) from public;
grant execute on function public.whatsapp_receive(text, text, text, text, text, timestamptz) to anon, authenticated;

-- Atualiza o status de uma mensagem enviada (entregue, lida, falhou)
create or replace function public.whatsapp_status(p_wa_message_id text, p_status text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.whatsapp_messages set status = p_status
  where wa_message_id = p_wa_message_id and direction = 'out'
    and p_status in ('sent', 'delivered', 'read', 'failed');
$$;
revoke all on function public.whatsapp_status(text, text) from public;
grant execute on function public.whatsapp_status(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
