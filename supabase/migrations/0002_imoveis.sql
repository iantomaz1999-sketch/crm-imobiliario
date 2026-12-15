-- Cadastro de imóveis no estilo portal imobiliário
-- Rode depois de 0001_crm_base.sql.

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  code text unique,                       -- código de referência (ex.: AP0123)
  slug text unique,                       -- endereço da página pública
  status text not null default 'rascunho'
    check (status in ('rascunho', 'ativo', 'reservado', 'vendido', 'alugado', 'inativo')),
  purpose text not null default 'venda' check (purpose in ('venda', 'locacao', 'venda_locacao')),
  type text not null default 'apartamento',
  title text not null,
  description text,

  -- Valores
  sale_price numeric(14, 2),
  rent_price numeric(14, 2),
  condo_fee numeric(12, 2),
  iptu numeric(12, 2),

  -- Medidas e cômodos
  area_useful numeric(10, 2),
  area_total numeric(10, 2),
  bedrooms int,
  suites int,
  bathrooms int,
  parking int,

  -- Endereço
  zip text,
  street text,
  number text,
  complement text,
  neighborhood text,
  city text,
  state text,
  latitude double precision,
  longitude double precision,
  show_address boolean not null default false,  -- mostrar número na página pública?

  features text[] not null default '{}',   -- piscina, churrasqueira, ...
  photos jsonb not null default '[]',      -- [{ "url": "...", "path": "..." }] na ordem de exibição
  video_url text,

  -- Proprietário (visível só para a equipe)
  owner_name text,
  owner_phone text,
  owner_notes text,

  -- Integrações
  loft_id text unique,
  publish_meta boolean not null default true,  -- incluir no feed da Meta

  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index properties_status_idx on public.properties (status, purpose, type);

-- Código sequencial automático (IM0001, IM0002...) quando não informado
create sequence public.properties_code_seq;

create or replace function public.properties_before_write()
returns trigger
language plpgsql
as $$
begin
  if new.code is null or btrim(new.code) = '' then
    new.code := 'IM' || lpad(nextval('public.properties_code_seq')::text, 4, '0');
  end if;
  if new.slug is null or btrim(new.slug) = '' then
    new.slug := lower(new.code);
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger properties_before_write
before insert or update on public.properties
for each row execute function public.properties_before_write();

-- Ligação entre lead e imóvel de interesse
alter table public.leads add column property_id uuid references public.properties (id) on delete set null;

-- Segurança
alter table public.properties enable row level security;

create policy "equipe acessa imóveis" on public.properties
  for all to authenticated using (true) with check (true);

-- Visitantes (página pública e feed) só leem imóveis ativos ou reservados, via a view abaixo
create view public.public_properties
with (security_invoker = false) as
select
  id, code, slug, status, purpose, type, title, description,
  sale_price, rent_price, condo_fee, iptu,
  area_useful, area_total, bedrooms, suites, bathrooms, parking,
  zip, case when show_address then street end as street,
  case when show_address then number end as number,
  neighborhood, city, state,
  case when show_address then latitude else round(latitude::numeric, 3)::double precision end as latitude,
  case when show_address then longitude else round(longitude::numeric, 3)::double precision end as longitude,
  features, photos, video_url, publish_meta, updated_at
from public.properties
where status in ('ativo', 'reservado');

grant select on public.public_properties to anon, authenticated;

-- Fotos: bucket público "imoveis"; só a equipe envia ou apaga
insert into storage.buckets (id, name, public)
values ('imoveis', 'imoveis', true)
on conflict (id) do nothing;

create policy "equipe envia fotos" on storage.objects
  for insert to authenticated with check (bucket_id = 'imoveis');
create policy "equipe atualiza fotos" on storage.objects
  for update to authenticated using (bucket_id = 'imoveis');
create policy "equipe apaga fotos" on storage.objects
  for delete to authenticated using (bucket_id = 'imoveis');
