-- Follow-up no caminho do lead, comissão ao entrar em negociação e funis editáveis.
-- Rode este arquivo no SQL Editor do Supabase depois da 0010. Pode rodar mais de uma vez.

-- 1. Cada anotação/atividade guarda em qual etapa o lead estava, para a linha do tempo por etapa
alter table public.activities
  add column if not exists stage_id uuid references public.stages (id) on delete set null;
create index if not exists activities_stage_idx on public.activities (lead_id, stage_id);

create or replace function public.activities_fill_stage()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.stage_id is null then
    select stage_id into new.stage_id from public.leads where id = new.lead_id;
  end if;
  return new;
end;
$$;
drop trigger if exists activities_fill_stage on public.activities;
create trigger activities_fill_stage
before insert on public.activities
for each row execute function public.activities_fill_stage();

-- Atividades antigas: deduz a etapa pelo histórico de mudanças de etapa ("A → B").
with ordered as (
  select
    a.id,
    a.lead_id,
    a.type,
    a.content,
    a.created_at,
    count(*) filter (where a.type = 'mudanca_etapa')
      over (partition by a.lead_id order by a.created_at, a.id) as grp
  from public.activities a
),
changes as (
  select lead_id, grp, trim(split_part(content, '→', 2)) as stage_name
  from ordered
  where type = 'mudanca_etapa'
),
first_change as (
  select distinct on (lead_id) lead_id, trim(split_part(content, '→', 1)) as stage_name
  from ordered
  where type = 'mudanca_etapa'
  order by lead_id, created_at, id
),
resolved as (
  select
    o.id,
    coalesce(
      c.stage_name,
      fc.stage_name,
      (select s.name from public.stages s join public.leads l on l.stage_id = s.id where l.id = o.lead_id)
    ) as stage_name,
    o.lead_id
  from ordered o
  left join changes c on c.lead_id = o.lead_id and c.grp = o.grp
  left join first_change fc on fc.lead_id = o.lead_id and o.grp = 0
)
update public.activities a
set stage_id = (
  select s.id
  from public.stages s
  join public.leads l on l.funnel_id = s.funnel_id
  where l.id = r.lead_id and s.name = r.stage_name
  order by s.position
  limit 1
)
from resolved r
where a.id = r.id and a.stage_id is null;

-- 2. Etapas que pedem a comissão quando o lead entra nelas (ex.: Negociação)
alter table public.stages add column if not exists asks_commission boolean not null default false;
update public.stages set asks_commission = true
where name ilike '%negocia%' and asks_commission = false;

-- 3. Ao chegar numa etapa de ganho, fecha o negócio que já estava em andamento
--    (aberto na negociação) em vez de deixar dois negócios.
create or replace function public.leads_open_deal()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  st public.stages;
  fn public.funnels;
  prop public.properties;
  k text;
begin
  if new.stage_id is not distinct from old.stage_id then
    return new;
  end if;
  select * into st from public.stages where id = new.stage_id;
  if st.kind <> 'won' then
    return new;
  end if;
  select * into fn from public.funnels where id = new.funnel_id;
  if fn.segment = 'captacao' then
    return new;
  end if;
  if exists (select 1 from public.deals where lead_id = new.id and status = 'em_andamento') then
    update public.deals
    set status = 'fechado', closed_at = coalesce(closed_at, current_date), updated_at = now()
    where lead_id = new.id and status = 'em_andamento';
    return new;
  end if;
  if exists (select 1 from public.deals where lead_id = new.id and status <> 'cancelado') then
    return new;
  end if;
  k := case when fn.segment = 'locacao' then 'locacao' else 'venda' end;
  if new.property_id is not null then
    select * into prop from public.properties where id = new.property_id;
  end if;
  insert into public.deals (lead_id, property_id, kind, status, value, commission_pct, closed_at, created_by)
  values (
    new.id, new.property_id, k, 'fechado',
    case when k = 'locacao' then prop.rent_price else prop.sale_price end,
    coalesce(prop.commission_pct, case when k = 'locacao' then 100 else 6 end),
    current_date, auth.uid()
  );
  return new;
end;
$$;
