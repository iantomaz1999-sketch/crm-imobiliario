-- Ficha de cadastro completa, compatível com os portais (ZAP, Viva Real, OLX, Imovelweb...)
-- Rode depois de 0003_confirmacao_proprietario.sql.

alter table public.properties
  -- Detalhes que os portais pedem
  add column usage text not null default 'residencial'
    check (usage in ('residencial', 'comercial', 'misto')),
  add column unit_floor int,              -- andar do imóvel
  add column building_floors int,         -- total de andares do prédio
  add column year_built int,
  add column virtual_tour_url text,

  -- Locação
  add column rent_guarantees text[] not null default '{}',  -- caucao, fiador, seguro_fianca, titulo_capitalizacao, carta_fianca

  -- Venda
  add column accepts_financing boolean,
  add column accepts_exchange boolean,

  -- Documentação e captação (só a equipe vê)
  add column registry_number text,        -- matrícula
  add column registry_office text,        -- cartório
  add column iptu_number text,            -- inscrição do IPTU
  add column keys_location text,          -- onde estão as chaves
  add column exclusive boolean not null default false,
  add column authorization_until date,    -- validade da autorização de venda/locação
  add column commission_pct numeric(5, 2),
  add column owner_email text,

  -- Divulgação
  add column publish_portals boolean not null default true;

-- Traz para os campos novos o que antes era marcado como item da ficha
update public.properties set
  accepts_financing = case when 'Aceita financiamento' = any(features) then true end,
  accepts_exchange = case when 'Aceita permuta' = any(features) then true end,
  features = array_replace(
    array_remove(array_remove(features, 'Aceita financiamento'), 'Aceita permuta'),
    'Quadra esportiva', 'Quadra poliesportiva');

-- A view pública ganha os campos novos que podem aparecer no anúncio (nada da documentação nem do proprietário)
create or replace view public.public_properties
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
  features, photos, video_url, publish_meta, updated_at,
  usage, unit_floor, building_floors, year_built, virtual_tour_url,
  rent_guarantees, accepts_financing, accepts_exchange, publish_portals
from public.properties
where status in ('ativo', 'reservado');

grant select on public.public_properties to anon, authenticated;

notify pgrst, 'reload schema';
