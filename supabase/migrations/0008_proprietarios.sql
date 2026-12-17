-- 0008: cadastro de proprietários e vínculo do imóvel com o proprietário.
-- Rode depois de 0007_pos_venda_confirmacao.sql. Pode rodar mais de uma vez sem problema.

create table if not exists public.owners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,                -- WhatsApp
  email text,
  document text,             -- CPF ou CNPJ
  notes text,
  lead_id uuid references public.leads (id) on delete set null,  -- quando veio da captação
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists owners_name_idx on public.owners (lower(name));
-- Só os números do telefone, para buscar e evitar cadastro duplicado
alter table public.owners
  add column if not exists phone_digits text
    generated always as (regexp_replace(coalesce(phone, ''), '\D', '', 'g')) stored;
create index if not exists owners_phone_digits_idx on public.owners (phone_digits);
create unique index if not exists owners_lead_idx on public.owners (lead_id) where lead_id is not null;

alter table public.owners enable row level security;

drop policy if exists "equipe acessa proprietários" on public.owners;
create policy "equipe acessa proprietários" on public.owners
  for all to authenticated using (true) with check (true);

-- O imóvel aponta para o proprietário. Os campos owner_name/owner_phone/owner_email
-- continuam no imóvel como cópia, para as telas e mensagens que já usam eles.
alter table public.properties
  add column if not exists owner_id uuid references public.owners (id) on delete set null;

create index if not exists properties_owner_idx on public.properties (owner_id);

-- Traz os proprietários que já estavam digitados nos imóveis: um cadastro por telefone
-- (ou por nome, quando não tem telefone), e vincula cada imóvel ao seu.
do $$
declare
  r record;
  new_id uuid;
begin
  for r in
    select
      coalesce(nullif(regexp_replace(coalesce(owner_phone, ''), '\D', '', 'g'), ''), 'nome:' || lower(trim(owner_name))) as k,
      (array_agg(trim(owner_name) order by updated_at desc) filter (where nullif(trim(owner_name), '') is not null))[1] as name,
      (array_agg(owner_phone order by updated_at desc) filter (where nullif(trim(owner_phone), '') is not null))[1] as phone,
      (array_agg(owner_email order by updated_at desc) filter (where nullif(trim(owner_email), '') is not null))[1] as email,
      array_agg(id) as ids
    from public.properties
    where owner_id is null
      and (nullif(trim(owner_name), '') is not null or nullif(trim(owner_phone), '') is not null)
    group by 1
  loop
    insert into public.owners (name, phone, email)
    values (coalesce(r.name, 'Proprietário ' || coalesce(r.phone, '')), r.phone, r.email)
    returning id into new_id;
    update public.properties set owner_id = new_id where id = any(r.ids);
  end loop;
end $$;

notify pgrst, 'reload schema';
