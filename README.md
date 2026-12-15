# CRM Imobiliário

CRM com funis de atendimento editáveis (Venda, Locação, Captação e quantos mais você quiser), ficha do lead com histórico, tarefas e WhatsApp em um toque. Funciona no computador e no celular.

Próximas etapas do plano: cadastro de imóveis no estilo portal, feed XML para a Meta e integração com a Loft CRM.

## Como colocar no ar (cerca de 15 minutos)

1. **Banco de dados (Supabase, plano gratuito)**
   - Crie uma conta em [supabase.com](https://supabase.com) e um projeto novo (região São Paulo).
   - No menu **SQL Editor**, cole o conteúdo de `supabase/migrations/0001_crm_base.sql` e clique em **Run**. Isso cria as tabelas, a segurança e os 3 funis iniciais.
   - Em **Project Settings > API**, copie a `Project URL` e a chave `anon public`.

2. **Hospedagem (Vercel, plano gratuito)**
   - Entre em [vercel.com](https://vercel.com) com sua conta do GitHub e importe este repositório.
   - Em **Environment Variables**, adicione:
     - `NEXT_PUBLIC_SUPABASE_URL` = a Project URL
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = a chave anon
   - Clique em **Deploy**.

3. **Primeiro acesso**
   - Abra o endereço que a Vercel gerar, clique em **Criar uma conta** e cadastre-se.
   - Para cada corretor da equipe, repita o cadastro com o e-mail dele.
   - Dica: depois que a equipe estiver cadastrada, desligue novos cadastros em Supabase > Authentication > Sign In / Providers > "Allow new users to sign up".

## O que já funciona

- **Funis por segmento:** crie, renomeie e arquive funis em *Configurar funis*.
- **Etapas editáveis:** nome, cor, ordem e tipo (em andamento, ganho, perdido).
- **Quadro Kanban:** arraste os leads entre etapas no computador ou use o seletor no celular.
- **Ficha do lead:** contato, origem, orçamento, responsável e observações. Dá para trocar o lead de funil.
- **Histórico automático:** cada mudança de etapa fica registrada.
- **Atividades e tarefas:** ligações, visitas, WhatsApp, notas e tarefas com data. A tela *Tarefas* mostra o que está pendente.
- **Alerta de lead parado:** o card mostra há quantos dias o lead está sem ação.

## Desenvolvimento local

```bash
cp .env.example .env.local   # preencha com os dados do Supabase
npm install
npm run dev
```
