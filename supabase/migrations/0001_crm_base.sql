-- CRM imobiliário: base de funis, etapas, leads e atividades
-- Rode este arquivo no SQL Editor do Supabase (ou com `supabase db push`).

create extension if not exists "pgcrypto";

-- Perfis da equipe (um por usuário do Supabase Auth)
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  role text not null default 'corretor' check (role in ('admin', 'corretor')),
  created_at timestamptz not null default now()
);

-- Funis de atendimento (um por segmento: venda, locação, captação...)
create table public.funnels (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  segment text,
  description text,
  position int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

-- Etapas de cada funil, em ordem
create table public.stages (
  id uuid primary key default gen_random_uuid(),
  funnel_id uuid not null references public.funnels (id) on delete cascade,
  name text not null,
  color text not null default '#64748b',
  position int not null default 0,
  kind text not null default 'open' check (kind in ('open', 'won', 'lost')),
  created_at timestamptz not null default now()
);
create index stages_funnel_idx on public.stages (funnel_id, position);

-- Leads / negócios
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  funnel_id uuid not null references public.funnels (id) on delete cascade,
  stage_id uuid not null references public.stages (id) on delete restrict,
  name text not null,
  phone text,
  email text,
  source text,
  interest text,
  budget numeric(14, 2),
  notes text,
  assigned_to uuid references public.profiles (id) on delete set null,
  loft_id text unique,
  position int not null default 0,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  stage_changed_at timestamptz not null default now()
);
create index leads_funnel_stage_idx on public.leads (funnel_id, stage_id, position);

-- Histórico e tarefas do lead
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads (id) on delete cascade,
  type text not null default 'nota' check (type in ('nota', 'ligacao', 'whatsapp', 'email', 'visita', 'tarefa', 'mudanca_etapa')),
  content text not null,
  due_at timestamptz,
  done boolean not null default false,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index activities_lead_idx on public.activities (lead_id, created_at desc);

-- Garante que a etapa pertence ao funil do lead e registra a mudança de etapa
create or replace function public.leads_before_write()
returns trigger
language plpgsql
as $$
begin
  if not exists (
    select 1 from public.stages s where s.id = new.stage_id and s.funnel_id = new.funnel_id
  ) then
    raise exception 'A etapa não pertence ao funil do lead';
  end if;
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.stage_id is distinct from old.stage_id then
    new.stage_changed_at := now();
  end if;
  return new;
end;
$$;

create trigger leads_before_write
before insert or update on public.leads
for each row execute function public.leads_before_write();

create or replace function public.leads_after_stage_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  old_name text;
  new_name text;
begin
  if new.stage_id is distinct from old.stage_id then
    select name into old_name from public.stages where id = old.stage_id;
    select name into new_name from public.stages where id = new.stage_id;
    insert into public.activities (lead_id, type, content, done)
    values (new.id, 'mudanca_etapa', coalesce(old_name, '?') || ' → ' || coalesce(new_name, '?'), true);
  end if;
  return new;
end;
$$;

create trigger leads_after_stage_change
after update of stage_id on public.leads
for each row execute function public.leads_after_stage_change();

-- Cria o perfil automaticamente quando alguém se cadastra
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Segurança: só usuários logados (a equipe) acessam os dados
alter table public.profiles enable row level security;
alter table public.funnels enable row level security;
alter table public.stages enable row level security;
alter table public.leads enable row level security;
alter table public.activities enable row level security;

create policy "equipe lê perfis" on public.profiles for select to authenticated using (true);
create policy "usuário edita o próprio perfil" on public.profiles for update to authenticated using (id = auth.uid());

create policy "equipe acessa funis" on public.funnels for all to authenticated using (true) with check (true);
create policy "equipe acessa etapas" on public.stages for all to authenticated using (true) with check (true);
create policy "equipe acessa leads" on public.leads for all to authenticated using (true) with check (true);
create policy "equipe acessa atividades" on public.activities for all to authenticated using (true) with check (true);

-- Funis iniciais (você pode editar tudo depois pelo app)
do $$
declare
  f uuid;
begin
  insert into public.funnels (name, segment, position) values ('Venda', 'venda', 0) returning id into f;
  insert into public.stages (funnel_id, name, color, position, kind) values
    (f, 'Novo lead', '#3b82f6', 0, 'open'),
    (f, 'Primeiro contato', '#8b5cf6', 1, 'open'),
    (f, 'Visita agendada', '#f59e0b', 2, 'open'),
    (f, 'Proposta', '#f97316', 3, 'open'),
    (f, 'Negociação / documentação', '#ec4899', 4, 'open'),
    (f, 'Vendido', '#16a34a', 5, 'won'),
    (f, 'Perdido', '#64748b', 6, 'lost');

  insert into public.funnels (name, segment, position) values ('Locação', 'locacao', 1) returning id into f;
  insert into public.stages (funnel_id, name, color, position, kind) values
    (f, 'Novo lead', '#3b82f6', 0, 'open'),
    (f, 'Primeiro contato', '#8b5cf6', 1, 'open'),
    (f, 'Visita agendada', '#f59e0b', 2, 'open'),
    (f, 'Análise de ficha', '#f97316', 3, 'open'),
    (f, 'Contrato', '#ec4899', 4, 'open'),
    (f, 'Alugado', '#16a34a', 5, 'won'),
    (f, 'Perdido', '#64748b', 6, 'lost');

  insert into public.funnels (name, segment, position) values ('Captação de proprietários', 'captacao', 2) returning id into f;
  insert into public.stages (funnel_id, name, color, position, kind) values
    (f, 'Contato inicial', '#3b82f6', 0, 'open'),
    (f, 'Avaliação agendada', '#8b5cf6', 1, 'open'),
    (f, 'Avaliação feita', '#f59e0b', 2, 'open'),
    (f, 'Autorização assinada', '#f97316', 3, 'open'),
    (f, 'Imóvel captado', '#16a34a', 4, 'won'),
    (f, 'Não captado', '#64748b', 5, 'lost');
end;
$$;
