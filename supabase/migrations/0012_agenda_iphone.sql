-- Agenda do iPhone: sincronização com o iCloud (nos dois sentidos) e link de assinatura (.ics).
-- Rode este arquivo no SQL Editor do Supabase depois das anteriores. Pode rodar mais de uma vez.

-- 1. Ligação de cada usuário com a agenda (cada corretor conecta a sua)
create table if not exists public.agenda_sync (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- Token secreto do link de assinatura (.ics)
  feed_token text not null unique
    default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  icloud_user text,              -- Apple ID (e-mail)
  icloud_password_enc text,      -- senha de app, criptografada com AGENDA_SECRET
  icloud_home text,              -- endereço das agendas da conta no iCloud
  icloud_calendar text,          -- endereço da agenda "CRM Imobiliário" criada pelo CRM
  last_pull_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
alter table public.agenda_sync enable row level security;
drop policy if exists "cada um acessa sua agenda" on public.agenda_sync;
create policy "cada um acessa sua agenda" on public.agenda_sync
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 2. Onde cada visita e tarefa está no iCloud
alter table public.visits add column if not exists icloud_href text;
alter table public.activities add column if not exists icloud_href text;

-- 3. Compromissos: criados no CRM ou vindos da agenda do iPhone
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  location text,
  notes text,
  origin text not null default 'crm' check (origin in ('crm', 'iphone')),
  icloud_href text,               -- arquivo do evento no iCloud
  icloud_key text,                -- href + ocorrência (eventos que se repetem)
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create unique index if not exists calendar_events_key_idx on public.calendar_events (created_by, icloud_key);
create index if not exists calendar_events_start_idx on public.calendar_events (created_by, starts_at);
alter table public.calendar_events enable row level security;
drop policy if exists "cada um acessa seus compromissos" on public.calendar_events;
create policy "cada um acessa seus compromissos" on public.calendar_events
  for all to authenticated using (created_by = auth.uid()) with check (created_by = auth.uid());

-- 4. Conteúdo do link de assinatura (.ics), lido sem login pelo token secreto
create or replace function public.agenda_feed(p_token text)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user uuid;
begin
  if p_token is null or length(p_token) < 32 then
    return null;
  end if;
  select user_id into v_user from public.agenda_sync where feed_token = p_token;
  if v_user is null then
    return null;
  end if;
  return json_build_object(
    'visits', coalesce((
      select json_agg(json_build_object(
        'id', v.id, 'scheduled_at', v.scheduled_at, 'status', v.status, 'confirmed', v.confirmed_at is not null,
        'lead_id', l.id, 'lead_name', l.name, 'lead_phone', l.phone,
        'code', p.code, 'title', p.title,
        'address', concat_ws(', ', p.street, p.number, p.neighborhood, p.city)
      ))
      from public.visits v
      join public.leads l on l.id = v.lead_id
      left join public.properties p on p.id = v.property_id
      where v.status = 'agendada' and v.scheduled_at > now() - interval '30 days'
    ), '[]'),
    'tasks', coalesce((
      select json_agg(json_build_object(
        'id', a.id, 'due_at', a.due_at, 'content', a.content, 'lead_id', l.id, 'lead_name', l.name
      ))
      from public.activities a
      join public.leads l on l.id = a.lead_id
      where a.type = 'tarefa' and not a.done and a.due_at is not null and a.due_at > now() - interval '30 days'
    ), '[]'),
    'events', coalesce((
      select json_agg(json_build_object(
        'id', e.id, 'title', e.title, 'starts_at', e.starts_at, 'ends_at', e.ends_at, 'all_day', e.all_day,
        'location', e.location, 'notes', e.notes
      ))
      from public.calendar_events e
      where e.created_by = v_user and e.origin = 'crm' and e.starts_at > now() - interval '30 days'
    ), '[]')
  );
end;
$$;
revoke all on function public.agenda_feed(text) from public;
grant execute on function public.agenda_feed(text) to anon, authenticated;
