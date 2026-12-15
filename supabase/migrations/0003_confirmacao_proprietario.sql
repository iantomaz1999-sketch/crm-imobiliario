-- Confirmação de imóveis pelo proprietário
-- Rode depois de 0002_imoveis.sql.

alter table public.properties
  add column confirm_token uuid not null default gen_random_uuid() unique,
  add column confirmed_at timestamptz,
  add column confirm_requested_at timestamptz;

-- Histórico das respostas do proprietário
create table public.property_confirmations (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  answer text not null check (answer in ('disponivel', 'vendido', 'alugado', 'indisponivel', 'corrigir')),
  new_sale_price numeric(14, 2),
  new_rent_price numeric(14, 2),
  note text,
  created_at timestamptz not null default now(),
  seen boolean not null default false
);
create index property_confirmations_property_idx on public.property_confirmations (property_id, created_at desc);

alter table public.property_confirmations enable row level security;
create policy "equipe acessa confirmações" on public.property_confirmations
  for all to authenticated using (true) with check (true);

-- Dados que o proprietário vê na página de confirmação (só com o link secreto)
create or replace function public.get_property_for_confirmation(p_token uuid)
returns table (
  code text,
  title text,
  status text,
  purpose text,
  type text,
  sale_price numeric,
  rent_price numeric,
  condo_fee numeric,
  iptu numeric,
  area_useful numeric,
  bedrooms int,
  bathrooms int,
  parking int,
  street text,
  number text,
  neighborhood text,
  city text,
  cover_url text,
  owner_name text,
  confirmed_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select p.code, p.title, p.status, p.purpose, p.type, p.sale_price, p.rent_price, p.condo_fee, p.iptu,
         p.area_useful, p.bedrooms, p.bathrooms, p.parking, p.street, p.number, p.neighborhood, p.city,
         p.photos -> 0 ->> 'url', split_part(coalesce(p.owner_name, ''), ' ', 1), p.confirmed_at
  from public.properties p
  where p.confirm_token = p_token;
$$;

-- Resposta do proprietário: registra e atualiza o imóvel
create or replace function public.submit_property_confirmation(
  p_token uuid,
  p_answer text,
  p_new_sale_price numeric default null,
  p_new_rent_price numeric default null,
  p_note text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if p_answer not in ('disponivel', 'vendido', 'alugado', 'indisponivel', 'corrigir') then
    raise exception 'Resposta inválida';
  end if;

  select id into v_id from public.properties where confirm_token = p_token;
  if v_id is null then
    return false;
  end if;

  insert into public.property_confirmations (property_id, answer, new_sale_price, new_rent_price, note)
  values (v_id, p_answer, p_new_sale_price, p_new_rent_price, left(p_note, 2000));

  update public.properties set
    confirmed_at = now(),
    status = case p_answer
      when 'vendido' then 'vendido'
      when 'alugado' then 'alugado'
      when 'indisponivel' then 'inativo'
      else status
    end,
    -- Preço novo informado pelo proprietário entra direto; demais correções ficam para a equipe revisar.
    sale_price = coalesce(p_new_sale_price, sale_price),
    rent_price = coalesce(p_new_rent_price, rent_price)
  where id = v_id;

  return true;
end;
$$;

revoke all on function public.get_property_for_confirmation(uuid) from public;
revoke all on function public.submit_property_confirmation(uuid, text, numeric, numeric, text) from public;
grant execute on function public.get_property_for_confirmation(uuid) to anon, authenticated;
grant execute on function public.submit_property_confirmation(uuid, text, numeric, numeric, text) to anon, authenticated;
