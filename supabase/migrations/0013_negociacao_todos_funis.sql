-- Etapa "Negociação" (que pede a comissão) em todos os funis de atendimento.
-- Rode depois da 0011 e da 0012. Pode rodar mais de uma vez.
-- Funis de captação de proprietários ficam de fora (não geram comissão de venda/locação).

-- Garante a coluna, caso a 0011 ainda não tenha sido rodada
alter table public.stages add column if not exists asks_commission boolean not null default false;
update public.stages set asks_commission = true
where name ilike '%negocia%' and asks_commission = false;

do $$
declare
  f record;
  pos int;
begin
  for f in
    select fn.id
    from public.funnels fn
    where coalesce(fn.segment, '') <> 'captacao'
      and fn.name not ilike '%capta%'
      and not exists (select 1 from public.stages s where s.funnel_id = fn.id and s.asks_commission)
  loop
    -- entra antes da etapa de contrato, se houver; senão antes da primeira etapa final (ganho/perdido)
    select min(position) into pos from public.stages where funnel_id = f.id and kind = 'open' and name ilike '%contrato%';
    if pos is null then
      select min(position) into pos from public.stages where funnel_id = f.id and kind <> 'open';
    end if;
    if pos is null then
      select coalesce(max(position) + 1, 0) into pos from public.stages where funnel_id = f.id;
    else
      update public.stages set position = position + 1 where funnel_id = f.id and position >= pos;
    end if;
    insert into public.stages (funnel_id, name, color, position, kind, asks_commission)
    values (f.id, 'Negociação', '#ec4899', pos, 'open', true);
  end loop;
end;
$$;
