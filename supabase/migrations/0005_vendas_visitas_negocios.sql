-- Match imóvel x lead, visitas, modelos de mensagem, captação de leads, negócios, metas e documentos
-- Rode depois de 0004_ficha_portais.sql. Pode ser rodado de novo sem erro.

-- 1. O que o lead procura (para cruzar com os imóveis). O orçamento máximo continua em "budget".
alter table public.leads
  add column if not exists want_purpose text check (want_purpose in ('venda', 'locacao')),
  add column if not exists want_types text[] not null default '{}',
  add column if not exists want_min_price numeric(14, 2),
  add column if not exists want_min_bedrooms int,
  add column if not exists want_min_parking int,
  add column if not exists want_neighborhoods text[] not null default '{}',
  add column if not exists want_city text,
  add column if not exists external_id text;
create unique index if not exists leads_external_id_idx on public.leads (external_id) where external_id is not null;

-- 4. Alerta de follow-up: dias sem contato aceitos em cada etapa
alter table public.stages add column if not exists followup_days int not null default 3;

-- 4. Modelos de mensagem de WhatsApp
create table if not exists public.message_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  body text not null,
  stage_id uuid references public.stages (id) on delete cascade,
  position int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.message_templates enable row level security;
drop policy if exists "equipe acessa modelos" on public.message_templates;
create policy "equipe acessa modelos" on public.message_templates
  for all to authenticated using (true) with check (true);

-- Modelos iniciais (só na primeira vez)
insert into public.message_templates (name, body, stage_id, position)
select t.name, t.body, s.id, t.pos
from (values
  ('Novo lead', 'Boas-vindas', 'Olá, {nome}! Aqui é o {corretor}, corretor de imóveis. Recebi seu contato{sobre_imovel}. Posso te ajudar com mais informações ou agendar uma visita?', 0),
  ('Primeiro contato', 'Opções de imóveis', 'Oi, {nome}! Separei algumas opções que combinam com o que você procura. Quer que eu te mande os links?', 0),
  ('Primeiro contato', 'Retomar contato', 'Oi, {nome}, tudo bem? Passando para saber se ainda está procurando imóvel. Tenho novidades que podem te interessar!', 1),
  ('Visita agendada', 'Confirmar visita', 'Oi, {nome}! Confirmando nossa visita{sobre_imovel}. Qualquer imprevisto, me avise por aqui.', 0),
  ('Proposta', 'Acompanhar proposta', 'Oi, {nome}! Como ficou sua decisão sobre o imóvel{sobre_imovel}? Posso ajudar a montar a proposta.', 0),
  ('Análise de ficha', 'Documentos da locação', 'Oi, {nome}! Para a análise da locação preciso de: RG/CNH, CPF, comprovante de renda dos últimos 3 meses e comprovante de residência. Pode me mandar por aqui?', 0),
  ('Negociação / documentação', 'Documentos da venda', 'Oi, {nome}! Para seguirmos com a compra, preciso de: RG/CNH, CPF, certidão de estado civil, comprovante de residência e de renda. Pode me mandar por aqui?', 0),
  ('Contato inicial', 'Captação', 'Olá, {nome}! Aqui é o {corretor}, corretor de imóveis em Rio Preto. Vi que você tem um imóvel e gostaria de ajudar a vender ou alugar. Podemos conversar?', 0)
) as t(stage_name, name, body, pos)
join public.stages s on s.name = t.stage_name
where not exists (select 1 from public.message_templates);

-- 3. Visitas
create table if not exists public.visits (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads (id) on delete cascade,
  property_id uuid references public.properties (id) on delete set null,
  scheduled_at timestamptz not null,
  status text not null default 'agendada'
    check (status in ('agendada', 'realizada', 'cancelada', 'nao_compareceu')),
  interest text check (interest in ('alto', 'medio', 'baixo')),
  feedback text,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists visits_scheduled_idx on public.visits (scheduled_at);
alter table public.visits enable row level security;
drop policy if exists "equipe acessa visitas" on public.visits;
create policy "equipe acessa visitas" on public.visits
  for all to authenticated using (true) with check (true);

-- 7 e 8. Negócios (vendas e locações fechadas ou em andamento), com comissão e documentos
create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads (id) on delete set null,
  property_id uuid references public.properties (id) on delete set null,
  kind text not null default 'venda' check (kind in ('venda', 'locacao')),
  status text not null default 'em_andamento' check (status in ('em_andamento', 'fechado', 'cancelado')),
  value numeric(14, 2),                 -- preço de venda ou aluguel mensal
  commission_pct numeric(5, 2),
  commission_value numeric(14, 2),
  commission_received numeric(14, 2) not null default 0,
  commission_due_date date,
  closed_at date,
  documents jsonb not null default '[]',   -- [{ "name": "...", "done": true }]
  contract jsonb not null default '{}',    -- dados para proposta e contrato (CPF, endereço, prazo...)
  notes text,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists deals_status_idx on public.deals (status, closed_at);
alter table public.deals enable row level security;
drop policy if exists "equipe acessa negócios" on public.deals;
create policy "equipe acessa negócios" on public.deals
  for all to authenticated using (true) with check (true);

-- 7. Metas do mês
create table if not exists public.goals (
  month date primary key,                -- primeiro dia do mês
  commission_target numeric(14, 2),
  deals_target int
);
alter table public.goals enable row level security;
drop policy if exists "equipe acessa metas" on public.goals;
create policy "equipe acessa metas" on public.goals
  for all to authenticated using (true) with check (true);

-- 7. Quando o lead chega numa etapa de ganho (Vendido, Alugado), abre o negócio automaticamente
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
drop trigger if exists leads_open_deal on public.leads;
create trigger leads_open_deal
after update of stage_id on public.leads
for each row execute function public.leads_open_deal();

-- 2. Captação de leads do site e dos portais (chamada pelo servidor do site; não exige login)
create or replace function public.capture_lead(
  p_name text,
  p_phone text,
  p_email text,
  p_message text,
  p_source text,
  p_property_code text,
  p_transaction text,      -- 'venda' ou 'locacao' (opcional)
  p_external_id text       -- id do lead no portal, evita duplicar
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  prop public.properties;
  seg text;
  fid uuid;
  sid uuid;
  lid uuid;
  digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  note text;
begin
  if coalesce(btrim(p_name), '') = '' or (digits = '' and coalesce(btrim(p_email), '') = '') then
    raise exception 'nome e telefone ou e-mail são obrigatórios';
  end if;
  if length(p_name) > 200 or length(coalesce(p_message, '')) > 5000 then
    raise exception 'dados grandes demais';
  end if;

  if p_external_id is not null then
    select id into lid from public.leads where external_id = p_external_id;
    if lid is not null then
      return lid;
    end if;
  end if;

  if p_property_code is not null then
    select * into prop from public.properties where upper(code) = upper(btrim(p_property_code));
  end if;

  seg := coalesce(
    p_transaction,
    case when prop.purpose = 'locacao' then 'locacao' else 'venda' end
  );
  select id into fid from public.funnels where segment = seg and not archived order by position limit 1;
  if fid is null then
    select id into fid from public.funnels where not archived order by position limit 1;
  end if;
  select id into sid from public.stages where funnel_id = fid order by position limit 1;

  note := concat_ws(E'\n',
    'Contato recebido por ' || coalesce(p_source, 'site') ||
      case when prop.code is not null then ' sobre o imóvel ' || prop.code else '' end || '.',
    nullif(btrim(coalesce(p_message, '')), ''));

  -- Mesmo telefone com lead aberto no funil: registra no lead existente em vez de duplicar
  if length(digits) >= 8 then
    select l.id into lid
    from public.leads l
    join public.stages s on s.id = l.stage_id
    where l.funnel_id = fid and s.kind = 'open'
      and right(regexp_replace(coalesce(l.phone, ''), '\D', '', 'g'), 8) = right(digits, 8)
    order by l.created_at desc
    limit 1;
  end if;

  if lid is null then
    insert into public.leads (funnel_id, stage_id, name, phone, email, source, interest, property_id, external_id,
                              want_purpose, created_by)
    values (fid, sid, btrim(p_name), nullif(btrim(coalesce(p_phone, '')), ''), nullif(btrim(coalesce(p_email, '')), ''),
            coalesce(p_source, 'Site'), case when prop.id is not null then prop.code || ' · ' || prop.title end,
            prop.id, p_external_id, seg, null)
    returning id into lid;
  elsif prop.id is not null then
    update public.leads set property_id = coalesce(property_id, prop.id), updated_at = now() where id = lid;
  end if;

  insert into public.activities (lead_id, type, content, done, created_by)
  values (lid, 'nota', note, true, null);
  return lid;
end;
$$;
revoke all on function public.capture_lead(text, text, text, text, text, text, text, text) from public;
grant execute on function public.capture_lead(text, text, text, text, text, text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
