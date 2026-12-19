-- Corrige imóveis que foram salvos com o valor dividido por mil
-- (ex.: digitou "200.000" e o sistema gravou 200).
-- Rode no Supabase > SQL Editor. Rode o PASSO 1 primeiro e confira a lista.

-- PASSO 1: ver os imóveis com valor suspeito (só leitura, não altera nada)
select id, title, purpose, sale_price, rent_price, condo_fee, iptu
from properties
where (sale_price is not null and sale_price < 10000)
   or (rent_price is not null and rent_price < 100)
order by updated_at desc nulls last;

-- PASSO 2: se a lista estiver certa, tire os "--" das linhas abaixo e rode.
-- Multiplica por 1000 só o que ficou claramente errado.
-- update properties set sale_price = sale_price * 1000
--   where sale_price is not null and sale_price < 10000;
-- update properties set rent_price = rent_price * 1000
--   where rent_price is not null and rent_price < 100;

-- Condomínio e IPTU podem ser valores pequenos de verdade (ex.: R$ 288,00),
-- então corrija esses um a um pela tela do imóvel no CRM.
