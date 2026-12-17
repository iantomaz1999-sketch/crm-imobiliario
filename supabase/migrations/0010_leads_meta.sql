-- Leads dos anúncios de cadastro do Facebook e do Instagram (Meta Lead Ads)
-- Rode depois de 0005_vendas_visitas_negocios.sql. Pode ser rodado de novo sem erro.

-- Cada formulário de anúncio da Meta aponta para um funil (e etapa) do CRM.
-- Um formulário novo entra aqui sozinho no primeiro lead; depois é só escolher o funil em
-- Integrações > Leads do Facebook e Instagram.
create table if not exists public.meta_lead_forms (
  form_id text primary key,
  name text,
  page_id text,
  funnel_id uuid references public.funnels (id) on delete set null,
  stage_id uuid references public.stages (id) on delete set null,
  source_label text,                          -- origem gravada no lead; vazio = "Facebook (anúncio)" / "Instagram (anúncio)"
  leads_count int not null default 0,
  last_lead_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.meta_lead_forms enable row level security;
drop policy if exists "equipe acessa formularios meta" on public.meta_lead_forms;
create policy "equipe acessa formularios meta" on public.meta_lead_forms
  for all to authenticated using (true) with check (true);

-- Recebe um lead da Meta (chamada pelo servidor do site depois de validar a assinatura da Meta
-- e buscar as respostas do formulário). Coloca no funil escolhido para o formulário, marca a
-- origem e não duplica: o mesmo lead da Meta nunca entra duas vezes, e um telefone com lead em
-- aberto no mesmo funil ganha só uma nota no histórico.
create or replace function public.meta_lead_receive(
  p_leadgen_id text,
  p_form_id text,
  p_form_name text,
  p_page_id text,
  p_platform text,         -- 'fb' ou 'ig'
  p_name text,
  p_phone text,
  p_email text,
  p_property_code text,
  p_answers text,          -- todas as respostas do formulário, já formatadas
  p_campaign text,
  p_ad text,
  p_created_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  frm public.meta_lead_forms;
  prop public.properties;
  ext text := 'meta:' || btrim(coalesce(p_leadgen_id, ''));
  fid uuid;
  sid uuid;
  lid uuid;
  src text;
  net text := case when lower(coalesce(p_platform, '')) in ('ig', 'instagram') then 'Instagram' else 'Facebook' end;
  digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  local_phone text;
  note text;
begin
  if coalesce(btrim(p_leadgen_id), '') = '' or coalesce(btrim(p_form_id), '') = '' then
    raise exception 'lead sem identificação';
  end if;
  if length(coalesce(p_answers, '')) > 8000 or length(coalesce(p_name, '')) > 200 then
    raise exception 'dados grandes demais';
  end if;

  select id into lid from public.leads where external_id = ext;
  if lid is not null then
    return lid; -- a Meta reenviou o mesmo lead
  end if;

  insert into public.meta_lead_forms (form_id, name, page_id)
  values (btrim(p_form_id), nullif(btrim(coalesce(p_form_name, '')), ''), nullif(btrim(coalesce(p_page_id, '')), ''))
  on conflict (form_id) do update
    set name = coalesce(excluded.name, meta_lead_forms.name),
        page_id = coalesce(excluded.page_id, meta_lead_forms.page_id);
  update public.meta_lead_forms
    set leads_count = leads_count + 1, last_lead_at = now()
    where form_id = btrim(p_form_id)
    returning * into frm;

  if p_property_code is not null and btrim(p_property_code) <> '' then
    select * into prop from public.properties where upper(code) = upper(btrim(p_property_code));
  end if;

  -- Funil: o escolhido para o formulário; senão, o de locação/venda conforme o imóvel; senão, o primeiro.
  select f.id into fid from public.funnels f where f.id = frm.funnel_id and not f.archived;
  if fid is null then
    select id into fid from public.funnels
      where segment = case when prop.purpose = 'locacao' then 'locacao' else 'venda' end and not archived
      order by position limit 1;
  end if;
  if fid is null then
    select id into fid from public.funnels where not archived order by position limit 1;
  end if;
  if fid is null then
    raise exception 'nenhum funil cadastrado';
  end if;
  select s.id into sid from public.stages s where s.id = frm.stage_id and s.funnel_id = fid;
  if sid is null then
    select id into sid from public.stages where funnel_id = fid order by position limit 1;
  end if;

  src := coalesce(
    nullif(btrim(coalesce(frm.source_label, '')), ''),
    net || ' (anúncio)'
  );

  note := concat_ws(E'\n',
    'Lead recebido pelo formulário "' || coalesce(frm.name, p_form_id) || '" no ' ||
      net ||
      case when prop.code is not null then ', sobre o imóvel ' || prop.code else '' end || '.',
    case when nullif(btrim(coalesce(p_campaign, '')), '') is not null then 'Campanha: ' || btrim(p_campaign) end,
    case when nullif(btrim(coalesce(p_ad, '')), '') is not null then 'Anúncio: ' || btrim(p_ad) end,
    nullif(btrim(coalesce(p_answers, '')), ''));

  -- Telefone no formato nacional, com DDD (a Meta manda +55...)
  local_phone := case when digits like '55%' and length(digits) >= 12 then substr(digits, 3) else nullif(digits, '') end;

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
                              want_purpose, created_by, created_at)
    values (fid, sid, coalesce(nullif(btrim(coalesce(p_name, '')), ''), 'Lead do ' || net),
            local_phone, nullif(btrim(coalesce(p_email, '')), ''), src,
            case when prop.id is not null then prop.code || ' · ' || prop.title else frm.name end,
            prop.id, ext, case when prop.purpose = 'locacao' then 'locacao' when prop.id is not null then 'venda' end,
            null, coalesce(p_created_at, now()))
    returning id into lid;
  else
    update public.leads set property_id = coalesce(property_id, prop.id), updated_at = now() where id = lid;
  end if;

  insert into public.activities (lead_id, type, content, done, created_by)
  values (lid, 'nota', note, true, null);
  return lid;
end;
$$;
revoke all on function public.meta_lead_receive(text, text, text, text, text, text, text, text, text, text, text, text, timestamptz) from public;
grant execute on function public.meta_lead_receive(text, text, text, text, text, text, text, text, text, text, text, text, timestamptz) to anon, authenticated;

notify pgrst, 'reload schema';
