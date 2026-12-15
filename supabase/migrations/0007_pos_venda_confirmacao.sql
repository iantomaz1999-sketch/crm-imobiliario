-- 0007: pós-venda (aniversários) e confirmação de presença nas visitas.
-- Pode rodar mais de uma vez sem problema.

-- Data de nascimento do cliente, para o lembrete de aniversário
alter table public.leads add column if not exists birth_date date;

-- Quando o cliente confirmou presença na visita
alter table public.visits add column if not exists confirmed_at timestamptz;

-- Mensagens prontas novas (só cria se ainda não existir uma com o mesmo nome)
insert into public.message_templates (name, body, position)
select t.name, t.body, t.pos
from (values
  ('Feliz aniversário', 'Feliz aniversário, {nome}! 🎉 Desejo muita saúde e realizações. Conte sempre comigo! {corretor}', 50),
  ('Aniversário da compra', 'Oi, {nome}! Hoje faz mais um ano que você conquistou seu imóvel. 🏡 Parabéns! Se precisar de qualquer coisa, inclusive avaliar ou anunciar, conte comigo. {corretor}', 51),
  ('Renovar exclusividade', 'Olá, {nome}! A autorização de venda do seu imóvel{sobre_imovel} está perto de vencer. Podemos renovar para eu continuar divulgando?', 52)
) as t(name, body, pos)
where not exists (select 1 from public.message_templates m where m.name = t.name);

notify pgrst, 'reload schema';
