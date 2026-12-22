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
   - Depois, rode `supabase/migrations/0008_proprietarios.sql` (cadastro de proprietários e vínculo do imóvel com o proprietário; os proprietários já digitados nos imóveis viram cadastros automaticamente).
   - Depois, rode `supabase/migrations/0009_avaliacoes.sql` (avaliações PTAM e laudos, amostra de referenciais, pesquisa de mercado e dados do avaliador).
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
     - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` = opcional, para a busca de endereço do Google Maps (veja abaixo)
   - Clique em **Deploy**.

3. **Primeiro acesso**
   - Abra o endereço que a Vercel gerar, clique em **Criar uma conta** e cadastre-se.
   - Para cada corretor da equipe, repita o cadastro com o e-mail dele.
   - Dica: depois que a equipe estiver cadastrada, desligue novos cadastros em Supabase > Authentication > Sign In / Providers > "Allow new users to sign up".

## O que já funciona

- **Funis por segmento:** crie, renomeie e arquive funis no botão *Configurar funil*, dentro da tela do funil.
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
- **Avaliação mercadológica (PTAM, laudo pericial e parecer de assistente técnico):** em *Avaliações* ou no botão *Nova avaliação (PTAM)* do imóvel. Os dados do cadastro e do proprietário já entram na caracterização (campos com os mesmos nomes do dicionário `campos-ptam.md`). A amostra sai da carteira, da *Pesquisa de mercado* ou é digitada. O CRM faz o Método Comparativo Direto com tratamento por fatores: fator de oferta, idade e conservação por Ross-Heidecke (tabela corrigida), topografia, nível e consistência do IBAPE/SP, separação terreno x construção pelo CUB, saneamento (média ± 30% ou Chauvenet), IC 80%, graus de fundamentação e precisão da NBR 14653-2, campo de arbítrio e arredondamento abaixo de 0,5%. O documento sai pronto para imprimir ou salvar em PDF, com memória de cálculo, valor por extenso, assinatura, currículo e tabelas; o que falta preencher aparece em amarelo. Sem CNAI em *Dados do avaliador*, o título vira "Parecer de Avaliação Mercadológica", sem selo.
- **Pesquisa de mercado:** cole a planilha "Imóveis à venda — Rio Preto e região" (com o cabeçalho) e os anúncios viram amostra para as avaliações, com R$/m² médio e mediano por filtro, e marcação de preço que caiu ou subiu quando o mesmo link volta.
- **Lead ligado ao imóvel:** na ficha do lead você escolhe o imóvel de interesse, e o imóvel mostra quem está interessado.

## Desenvolvimento local

```bash
cp .env.example .env.local   # preencha com os dados do Supabase
npm install
npm run dev
```

## Endereço automático no cadastro do imóvel

No cadastro, a seção **Localização** tem uma busca de endereço: digite rua e número, escolha a sugestão e o CRM preenche rua, número, bairro, cidade, UF, CEP e coloca o pino no mapa. Arraste o pino (ou clique no mapa) para acertar o ponto exato, ou use "Estou no imóvel: usar minha localização" pelo celular. O CEP continua preenchendo o endereço sozinho (ViaCEP).

**Sem chave nenhuma** tudo isso já funciona pelo OpenStreetMap, de graça. **Com a chave do Google**, as sugestões vêm do Google Maps, que acha mais endereços com número. Para ligar:

1. Entre em [console.cloud.google.com](https://console.cloud.google.com), crie um projeto (ex.: "CRM Imobiliário") e ative o faturamento. O Google dá um crédito mensal gratuito; o uso de uma imobiliária costuma ficar dentro dele.
2. Em **APIs e serviços > Biblioteca**, ative **Maps JavaScript API** e **Places API (New)**.
3. Em **APIs e serviços > Credenciais > Criar credenciais > Chave de API**. Edite a chave:
   - **Restrições de aplicativo**: "Sites", adicionando `https://crm-imobiliario-kappa.vercel.app/*` (e `http://localhost:3000/*` para testes).
   - **Restrições de API**: só Maps JavaScript API e Places API (New).
4. Na Vercel: **Settings > Environment Variables**, crie `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` com a chave e faça um **Redeploy**.

Se a chave estiver errada ou sem as APIs ativas, a busca volta sozinha para o OpenStreetMap.

## ZAP Imóveis, Viva Real e OLX

O link `/feed/vrsync.xml` lista os imóveis ativos com a ficha completa no padrão VRSync. Cadastre-o no Canal Pro (Integrações). Defina a variável `CONTATO_EMAIL` na Vercel, porque os portais exigem um e-mail de contato. A página de cada imóvel no CRM mostra o que falta para ele entrar no envio.

## Outros portais (Imovelweb, Chaves na Mão, 123i e outros)

Cada portal lê um padrão de XML, e o CRM gera um link para cada um, sempre com os mesmos imóveis do envio para o ZAP:

| Link | Padrão | Portais |
| --- | --- | --- |
| `/feed/vrsync.xml` | VRSync | ZAP, Viva Real, OLX, 123i, SP Imóvel e portais que aceitam o padrão Viva Real |
| `/feed/zap-classico.xml` | ZAP clássico (raiz `<Carga>`) | Imovelweb, Portal CRECI e portais que pedem o "XML padrão de mercado" |
| `/feed/chavesnamao.xml` | Próprio do Chaves na Mão (raiz `<Document>`) | Chaves na Mão |

O passo a passo de cada portal está em *Configurações > Integrações > Outros portais*. Se o Chaves na Mão passar um código de cliente, cadastre-o na variável `CHAVESNAMAO_CODIGO_CLIENTE`.
## Leads do Facebook e do Instagram (Lead Ads)

Quem preenche o formulário de um anúncio de cadastro no Facebook ou no Instagram entra sozinho no funil escolhido para aquele formulário, com a origem "Facebook (anúncio)" ou "Instagram (anúncio)" (ou um nome seu) e todas as respostas no histórico. O mesmo lead nunca entra duas vezes, e um telefone que já tem lead em aberto no funil ganha só uma nota.

1. Rode `supabase/migrations/0010_leads_meta.sql` no SQL Editor do Supabase.
2. Siga o passo a passo em *Integrações > Leads do Facebook e do Instagram* (`/configuracoes/leads-redes`): webhook do objeto Page com o campo `leadgen` apontando para `/api/leads/meta`, token sem validade de um usuário do sistema e as variáveis `META_PAGE_ID` e `META_ACCESS_TOKEN` na Vercel.
3. Na mesma tela, ligue a página ao CRM, busque os formulários e escolha o funil e a etapa de cada um. O botão *Buscar agora* traz leads dos últimos 90 dias que ficaram para trás.
