-- 0009: avaliação mercadológica (PTAM, laudo pericial e parecer de assistente técnico),
-- pesquisa de mercado (anúncios coletados) e dados fixos do avaliador.
-- Rode depois de 0008_proprietarios.sql. Pode rodar mais de uma vez sem problema.

-- 1. Dados fixos do avaliador (uma linha só), usados no encerramento e no currículo do PTAM
create table if not exists public.appraiser_profile (
  id int primary key default 1 check (id = 1),
  name text,
  cpf text,
  creci text,
  cnai text,              -- sem CNAI o documento vira "Parecer de Avaliação Mercadológica", sem selo
  address text,
  phone text,
  email text,
  education text,         -- formação
  experience text,        -- experiência profissional
  courses text,           -- cursos e certificados
  works text,             -- trabalhos prestados
  initials text not null default 'IT',  -- prefixo do nº do PTAM (ex.: IT0001)
  default_city text not null default 'São José do Rio Preto/SP',
  updated_at timestamptz not null default now()
);
insert into public.appraiser_profile (id, name, courses)
values (1, 'Ian Tomaz', 'Curso de Avaliação de Imóveis — IBRESP')
on conflict (id) do nothing;

alter table public.appraiser_profile enable row level security;
drop policy if exists "equipe acessa avaliador" on public.appraiser_profile;
create policy "equipe acessa avaliador" on public.appraiser_profile
  for all to authenticated using (true) with check (true);

-- 2. Avaliações
create sequence if not exists public.appraisal_number_seq;

create table if not exists public.appraisals (
  id uuid primary key default gen_random_uuid(),
  number text not null,                     -- nº do PTAM (iniciais + sequência)
  property_id uuid references public.properties (id) on delete set null,
  owner_id uuid references public.owners (id) on delete set null,
  lead_id uuid references public.leads (id) on delete set null,
  status text not null default 'proposta'
    check (status in ('proposta', 'vistoria', 'calculo', 'emitido', 'entregue', 'cancelado')),
  doc_type text not null default 'ptam'
    check (doc_type in ('ptam', 'laudo_pericial', 'parecer_assistente')),
  purpose text not null default 'venda' check (purpose in ('venda', 'locacao')),
  -- Caracterização (campos de campos-ptam.md: solicitante, imovel, vistoria, mercado, judicial)
  data jsonb not null default '{}'::jsonb,
  -- Parâmetros do cálculo
  method text not null default 'direto'
    check (method in ('direto', 'terreno_mais_construcao', 'terreno_de_edificados')),
  offer_discount numeric(5, 2) not null default 5,    -- fator de oferta, em %
  age_criterion text not null default 'diferenca' check (age_criterion in ('diferenca', 'razao', 'nenhum')),
  sanitize text not null default 'media30' check (sanitize in ('media30', 'chauvenet', 'nenhum')),
  cub_standard text,                                  -- ex.: R1-N
  cub_month text,                                     -- ex.: 11/2026
  cub_value numeric(12, 2),                           -- R$/m², sem desoneração
  fund_item1 int not null default 2 check (fund_item1 between 1 and 3),  -- caracterização do avaliando
  fund_item3 int not null default 2 check (fund_item3 between 1 and 3),  -- identificação dos dados
  adopted_value numeric(14, 2),                       -- valor adotado (vazio = arredondamento sugerido)
  -- Resultado gravado na emissão (para listar e para o histórico do imóvel)
  calculated_value numeric(14, 2),
  final_value numeric(14, 2),
  grade_fundamentacao text,
  grade_precisao text,
  -- Contratação e entrega
  fee numeric(12, 2),
  fee_paid boolean not null default false,
  reference_date date,
  issued_at date,
  delivered_at date,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists appraisals_number_idx on public.appraisals (number);
create index if not exists appraisals_property_idx on public.appraisals (property_id);
create index if not exists appraisals_owner_idx on public.appraisals (owner_id);

alter table public.appraisals enable row level security;
drop policy if exists "equipe acessa avaliações" on public.appraisals;
create policy "equipe acessa avaliações" on public.appraisals
  for all to authenticated using (true) with check (true);

-- Próximo nº livre do PTAM com as iniciais do avaliador
create or replace function public.next_appraisal_number()
returns text
language plpgsql
security invoker
as $$
declare
  prefix text;
  candidate text;
begin
  select coalesce(nullif(trim(initials), ''), 'IT') into prefix from public.appraiser_profile where id = 1;
  prefix := coalesce(prefix, 'IT');
  loop
    candidate := prefix || lpad(nextval('public.appraisal_number_seq')::text, 4, '0');
    exit when not exists (select 1 from public.appraisals where number = candidate);
  end loop;
  return candidate;
end $$;

-- 3. Pesquisa de mercado: anúncios coletados (planilha "Imóveis à venda — Rio Preto e região")
create table if not exists public.market_listings (
  id uuid primary key default gen_random_uuid(),
  purpose text not null default 'venda' check (purpose in ('venda', 'locacao')),
  city text,
  neighborhood text,          -- bairro / condomínio
  type text,                  -- texto livre (Apartamento, Casa, Terreno...)
  area numeric(12, 2),
  land_area numeric(12, 2),
  bedrooms int,
  bathrooms int,
  parking int,
  price numeric(14, 2),
  condo_fee numeric(12, 2),
  iptu numeric(12, 2),
  advertiser text,            -- anunciante / imobiliária
  contact text,
  link text,
  collected_at date not null default current_date,
  status text not null default 'ativo'
    check (status in ('novo', 'ativo', 'preco_caiu', 'preco_subiu', 'saiu_do_ar')),
  previous_price numeric(14, 2),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists market_listings_city_idx on public.market_listings (lower(city), lower(neighborhood));
create unique index if not exists market_listings_link_idx on public.market_listings (link) where link is not null;

alter table public.market_listings enable row level security;
drop policy if exists "equipe acessa pesquisa de mercado" on public.market_listings;
create policy "equipe acessa pesquisa de mercado" on public.market_listings
  for all to authenticated using (true) with check (true);

-- 4. Referenciais (amostra) de cada avaliação
create table if not exists public.appraisal_comparables (
  id uuid primary key default gen_random_uuid(),
  appraisal_id uuid not null references public.appraisals (id) on delete cascade,
  position int not null default 0,
  property_id uuid references public.properties (id) on delete set null,       -- veio da carteira
  listing_id uuid references public.market_listings (id) on delete set null,  -- veio da pesquisa
  address text,
  neighborhood text,
  type text,
  area numeric(12, 2),          -- área usada na comparação (construída/privativa; terreno se for lote)
  land_area numeric(12, 2),     -- terreno (para separar terreno x construção)
  built_area numeric(12, 2),    -- construção (para separar terreno x construção)
  age numeric(6, 1),            -- idade real ou, na falta, aparente (anos)
  conservation text check (conservation in ('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H')),
  standard text,                -- econômico, simples, médio, fino, luxo
  topography text,              -- chave da tabela IBAPE/SP
  street_level text,
  consistency text,
  extra_factors jsonb not null default '[]'::jsonb,  -- [{ "name": "...", "subject": 1, "comp": 0.9 }]
  price numeric(14, 2) not null,
  nature text not null default 'oferta' check (nature in ('oferta', 'transacao')),
  ref_date date,
  source text,                  -- portal, imobiliária ou corretor
  contact text,
  link text,
  has_photo boolean not null default false,
  excluded boolean not null default false,  -- tirado da amostra à mão
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists appraisal_comparables_appraisal_idx on public.appraisal_comparables (appraisal_id, position);

alter table public.appraisal_comparables enable row level security;
drop policy if exists "equipe acessa referenciais" on public.appraisal_comparables;
create policy "equipe acessa referenciais" on public.appraisal_comparables
  for all to authenticated using (true) with check (true);

notify pgrst, 'reload schema';
