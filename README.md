# CRM Imobiliário

CRM com funis de atendimento editáveis (Venda, Locação, Captação e quantos mais você quiser), ficha do lead com histórico, tarefas e WhatsApp em um toque. Funciona no computador e no celular.

Inclui também o cadastro de imóveis no estilo portal, com fotos e página pública para divulgar.

Próxima etapa do plano: integração com a Loft CRM.

## Como colocar no ar (cerca de 15 minutos)

1. **Banco de dados (Supabase, plano gratuito)**
   - Crie uma conta em [supabase.com](https://supabase.com) e um projeto novo (região São Paulo).
   - No menu **SQL Editor**, cole o conteúdo de `supabase/migrations/0001_crm_base.sql` e clique em **Run**. Isso cria as tabelas, a segurança e os 3 funis iniciais.
   - Depois, numa nova consulta, cole `supabase/migrations/0002_imoveis.sql` e clique em **Run**. Isso cria o cadastro de imóveis e a pasta de fotos.
   - Depois rode `supabase/migrations/0003_confirmacao_proprietario.sql` (confirmação dos imóveis pelo proprietário).
   - Depois rode `supabase/migrations/0004_ficha_portais.sql` (ficha completa e envio para ZAP, Viva Real e OLX).
   - Depois rode `supabase/migrations/0005_vendas_visitas_negocios.sql` (match, visitas, mensagens, captação de leads, negócios e metas).
   - Depois, rode `supabase/migrations/0006_whatsapp.sql` (conversas do WhatsApp pela API oficial).
   - Depois, rode `supabase/migrations/0007_pos_venda_confirmacao.sql` (aniversários do pós-venda e confirmação de presença nas visitas).
   - Depois, rode `supabase/migrations/0010_leads_meta.sql` (leads dos anúncios de cadastro do Facebook e do Instagram).
   - Em **Project Settings > API**, copie a `Project URL` e a chave `anon public`.

2. **Hospedagem (Vercel, plano gratuito)**
   - Entre em [vercel.com](https://vercel.com) com sua conta do GitHub e importe este repositório.
   - Em **Environment Variables**, adicione:
     - `NEXT_PUBLIC_SUPABASE_URL` = a Project URL
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = a chave anon
     - `NEXT_PUBLIC_NOME_IMOBILIARIA` = o nome que aparece na página pública dos imóveis
     - `NEXT_PUBLIC_WHATSAPP_CONTATO` = o WhatsApp que recebe os interessados, com DDD (ex.: 17999999999)
     - `NEXT_PUBLIC_SITE_URL` = o endereço do site (ex.: https://crm-imobiliario-kappa.vercel.app)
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
- **Cadastro de imóveis estilo portal:** finalidade, tipo, valores (venda, aluguel, condomínio, IPTU), áreas, cômodos, diferenciais, endereço com busca por CEP, mapa, vídeo e dados do proprietário (só a equipe vê).
- **Fotos:** envio pelo celular ou computador, já reduzidas para carregar rápido, com capa e ordem ajustáveis.
- **Página pública do imóvel** (`/imovel/...`): galeria, ficha, mapa e botão de WhatsApp, com prévia bonita ao compartilhar no WhatsApp e no Facebook. Só aparece quando o imóvel está *Ativo* ou *Reservado*, e o número da casa só aparece se você marcar.
- **Catálogo da Meta:** o link `/feed/meta.xml` lista os imóveis ativos no formato de catálogo de imóveis da Meta, para anúncios no Facebook e no Instagram. Passo a passo em *Integrações*.
- **Kit Marketplace:** em cada imóvel, o botão *Publicar no Marketplace* junta fotos para baixar, título, preço e descrição prontos para colar.
- **Confirmação pelo proprietário:** cada imóvel tem um link secreto (`/confirmar/...`). O CRM abre o seu WhatsApp com a mensagem pronta; o proprietário toca em "tudo certo", "preciso corrigir" (com novo preço) ou "não está mais disponível". A resposta atualiza o imóvel na hora (vendido/alugado sai do portal e do feed) e aparece no painel. O painel lista os imóveis ativos sem confirmação há 30 dias ou mais.
- **Lead ligado ao imóvel:** na ficha do lead você escolhe o imóvel de interesse, e o imóvel mostra quem está interessado.

## Desenvolvimento local

```bash
cp .env.example .env.local   # preencha com os dados do Supabase
npm install
npm run dev
```

## ZAP Imóveis, Viva Real e OLX

O link `/feed/vrsync.xml` lista os imóveis ativos com a ficha completa no padrão VRSync. Cadastre-o no Canal Pro (Integrações). Defina a variável `CONTATO_EMAIL` na Vercel, porque os portais exigem um e-mail de contato. A página de cada imóvel no CRM mostra o que falta para ele entrar no envio.

## Leads do Facebook e do Instagram (Lead Ads)

Quem preenche o formulário de um anúncio de cadastro no Facebook ou no Instagram entra sozinho no funil escolhido para aquele formulário, com a origem "Facebook (anúncio)" ou "Instagram (anúncio)" (ou um nome seu) e todas as respostas no histórico. O mesmo lead nunca entra duas vezes, e um telefone que já tem lead em aberto no funil ganha só uma nota.

1. Rode `supabase/migrations/0010_leads_meta.sql` no SQL Editor do Supabase.
2. Siga o passo a passo em *Integrações > Leads do Facebook e do Instagram* (`/configuracoes/leads-redes`): webhook do objeto Page com o campo `leadgen` apontando para `/api/leads/meta`, token sem validade de um usuário do sistema e as variáveis `META_PAGE_ID` e `META_ACCESS_TOKEN` na Vercel.
3. Na mesma tela, ligue a página ao CRM, busque os formulários e escolha o funil e a etapa de cada um. O botão *Buscar agora* traz leads dos últimos 90 dias que ficaram para trás.
