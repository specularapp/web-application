# Roteiro da análise da Meta (WhatsApp e Instagram)

Atualizado em 9 de dezembro de 2026. Graph API **v27.0**. Tudo em HTTPS.

Este roteiro diz o que colar em cada campo do painel da Meta, o que o sistema já faz e o que falta. Nenhum segredo fica aqui: App Secret e token de verificação vão direto para as variáveis da Vercel, nunca por chat.

## 1. Comum aos dois apps

| Campo no painel | Valor |
| --- | --- |
| Domínios do app | `specular.com.br`, `www.specular.com.br`, `app.specular.com.br` |
| URL do site | `https://www.specular.com.br` |
| Política de privacidade | `https://www.specular.com.br/privacidade` |
| Termos de uso | `https://www.specular.com.br/termos` |
| Exclusão de dados (callback) | `https://app.specular.com.br/api/meta/exclusao-de-dados` |
| Exclusão de dados (instruções, se pedir URL) | `https://www.specular.com.br/exclusao-de-dados` |
| Desautorização (callback) | `https://app.specular.com.br/api/meta/desautorizar` |
| E-mail de contato e de privacidade | `admin@specular.com.br` |
| Ícone 1024 x 1024 | `marca-equipe/simbolo-s/perfil-s-fundo-preto.png` |
| Categoria | Negócios (a mais próxima de "Business" na lista) |

As páginas abrem sem login, no www e no app. A página de status da exclusão é `https://www.specular.com.br/exclusao-de-dados/status?codigo=<código>`.

### Serviços que guardam ou processam dados

Esta lista também está na Política de Privacidade (seção dos operadores).

| Serviço | Para quê | Onde |
| --- | --- | --- |
| Vercel | Hospedagem do sistema e entrega das páginas | Estados Unidos |
| Supabase | Banco de dados, autenticação e arquivos | Estados Unidos (Oregon) |
| Upstash | Cache e controle de acesso por tempo | Estados Unidos |
| Resend | Envio de e-mails | Brasil (São Paulo) |
| Stripe | Pagamento da assinatura | Estados Unidos |
| Cloudflare Turnstile | Proteção contra robôs nos formulários | Global |
| OpenAI | Recursos de IA, quando usados | Estados Unidos |
| Meta | Mensagens do WhatsApp e do Instagram conectados pela equipe | Global |

### Como os callbacks respondem (testado localmente com assinatura de teste)

- **Exclusão de dados**: recebe `signed_request`, confere o HMAC-SHA256 com o App Secret, apaga as conexões e as conversas daquela conta e responde `{"url": "...", "confirmation_code": "XXXXXXXXXXXX"}`. Assinatura errada recebe 400.
- **Desautorização**: confere a assinatura, apaga as conexões daquela conta e responde 200.
- **Webhook**: a verificação (GET) compara o token em tempo constante e devolve o `hub.challenge`; o POST confere `X-Hub-Signature-256` antes de tudo, responde 200 na hora, processa depois e ignora reentregas (id da mensagem único na conversa) e ecos do Instagram. Campo que o sistema não usa também recebe 200: entra assinado, vira nenhum evento e é descartado (vale para `message_template_quality_update`, `message_template_components_update`, `template_category_update`, `phone_number_quality_update` e `user_preferences`, assinados a mais em 2026-12-11).

### Usuário de teste para o revisor

`npm run meta:reviewer` (2026-12-11) cria ou refaz a conta `revisao.meta@specular.com.br`: e-mail já confirmado, senha forte nova a cada vez, sem autenticador e sem o convite de cadastrar um (`app_metadata.mfa_invite = false`, que o proxy lê), dona da "Equipe de revisão da Meta" no plano Alliance ativo por um ano, sem Stripe, com o assistente de configuração da equipe já concluído (o revisor cai direto no painel). Testado em produção em 2026-12-11: o login vai direto ao painel, e a aba Conectar do WhatsApp só tem o botão da Meta. O login é só e-mail e senha, sem código por e-mail. A senha não aparece na tela: vai para `.env.meta-reviewer` (fora do git) e para a área de transferência, e é colada no campo de instruções de teste da submissão, nunca aqui. O login dessa conta não exige o Turnstile (`src/features/auth/review-accounts.ts`): no teste de 2026-12-11 a Cloudflare falhou a verificação num navegador embutido (erro 600010) e o login girava para sempre. Para todo mundo, o envio agora desiste de esperar o token depois de seis segundos e mostra a mensagem de verificação, em vez de girar. Tire o e-mail da lista quando a análise terminar.

### Pré-requisitos da Meta

- **Verificação da empresa** concluída no Business Manager. Sem ela não há Acesso Avançado nem Tech Provider.
- **Acesso Avançado** pedido em cada permissão, com o app em modo Live.
- **Um vídeo por permissão**, com legendas em inglês ou interface em inglês. Vídeo juntando permissões é reprovado.

## 2. App do WhatsApp (coexistência)

### Painel

1. Produtos: **WhatsApp** e **Login do Facebook para empresas**.
2. Login do Facebook para empresas, Configurações: ligar Client OAuth, Web OAuth, Enforce HTTPS, Embedded Browser OAuth, Strict Mode e **Login with JavaScript SDK**.
   - Domínios permitidos do SDK: `https://app.specular.com.br`
   - URIs de redirecionamento válidas: `https://app.specular.com.br/api/meta/conectar/retorno`
3. Login do Facebook para empresas, Configurações (Configurations): criar uma com a variação **Embedded Signup** e as permissões `whatsapp_business_management` e `whatsapp_business_messaging`. O id dela é o `config_id`.
4. WhatsApp, Configuração, Webhook:
   - URL de retorno: `https://app.specular.com.br/api/webhooks/meta`
   - Token de verificação: o mesmo valor de `META_VERIFY_TOKEN` na Vercel
   - Campos: `messages`, `smb_message_echoes`, `history`, `smb_app_state_sync`, `account_update`, `message_template_status_update`. Os assinados a mais (`message_template_quality_update`, `message_template_components_update`, `template_category_update`, `phone_number_quality_update`, `user_preferences`) recebem 200 e são ignorados.
5. Webhooks do objeto **Application**: assinar `business_integration_uninstall` na mesma URL. É por ele que a casa sabe que o cliente tirou a integração.

### Variáveis na Vercel

| Variável | O que é |
| --- | --- |
| `META_APP_ID` | ID do app |
| `META_APP_SECRET` | Chave secreta do app |
| `META_WHATSAPP_CONFIG_ID` | `config_id` do cadastro incorporado |
| `META_VERIFY_TOKEN` | Texto aleatório longo (gere com `openssl rand -hex 32`) |
| `META_GRAPH_VERSION` | `v27.0` (já é o padrão) |

### O que o sistema faz

- **Onde fica o botão**: Configurações, Integrações, Canais, WhatsApp, **Conectar WhatsApp**. Ele abre o popup da Meta pelo SDK com `featureType: "whatsapp_business_app_onboarding"`.
- **Ordem das chamadas** (no servidor, nunca no navegador):
  1. Troca o `code` pelo token (o código vale 5 minutos).
  2. `POST /{waba-id}/subscribed_apps`.
  3. `GET /{phone-number-id}?fields=is_on_biz_app,platform_type`. Só segue na coexistência se vier `true` e `CLOUD_API`.
  4. `POST /{phone-number-id}/smb_app_data` com `smb_app_state_sync` (contatos).
  5. Cinco segundos depois, a mesma chamada com `history` (histórico de até 180 dias).
- **Na coexistência o número não é registrado de novo.** Chamar `register` derrubaria o app do celular. Número novo, fora do app, é registrado na Cloud API como antes.
- **Guarda**: id de quem autorizou, portfólio do cliente, `platform_type`, se é coexistência e quando os contatos e o histórico foram pedidos.
- **Webhook da coexistência**:
  - O que a pessoa manda pelo celular (`smb_message_echoes`) entra na conversa como mensagem da equipe, e a automação para de responder aquela conversa.
  - O histórico (`history`) entra nas conversas sem marcar centenas de não lidas.
  - Os contatos do celular (`smb_app_state_sync`) preenchem o nome das conversas sem nome.
  - `account_update` com `PARTNER_REMOVED` ou `ACCOUNT_OFFBOARDED` apaga a conexão.
- **Desconectar** tira a inscrição do app na conta (`DELETE subscribed_apps`) antes de apagar.
- **Telas para o vídeo**: conversas em `/whatsapp`, modelos em `/whatsapp/modelos`, transmissões em `/whatsapp/transmissoes`.

### Vídeos da análise

- `whatsapp_business_messaging`: mandar uma mensagem pela Specular e mostrá-la chegando no WhatsApp do celular.
- `whatsapp_business_management`: criar um modelo em `/whatsapp/modelos` e mostrá-lo em análise na Meta.

### Limites da coexistência para avisar o cliente

- Vazão fixa de 20 mensagens por segundo.
- App WhatsApp Business 2.24.17 ou mais novo.
- Grupos, mensagens temporárias, visualização única, chamadas, status e etiquetas não passam pela API.
- Pelo celular a mensagem segue grátis; pela API é cobrada e respeita a janela de 24 horas.
- A janela para pedir contatos e histórico é de 24 horas depois do cadastro, e cada pedido só pode ser feito uma vez.

## 3. App do Instagram (login unificado)

Desde 2026-12-13 o Instagram tem **app próprio**, separado do app do WhatsApp (que está em análise e não muda), com endereços dele. O sistema ainda aceita o Instagram no mesmo app do WhatsApp: sem `META_INSTAGRAM_APP_ID`, valem os endereços da seção 1.

### Painel (app próprio)

1. Produtos: **Instagram** (API do Instagram com login unificado) e **Login do Facebook para empresas**.
2. Login do Facebook para empresas, Configurações:
   - URIs de redirecionamento válidas: `https://app.specular.com.br/api/instagram/conectar/retorno`
3. Configuração própria do Instagram com as permissões `instagram_basic`, `instagram_manage_messages` e `instagram_manage_comments`. O id dela é o `config_id`.
4. Webhook do objeto **Instagram**:
   - URL de retorno: `https://app.specular.com.br/api/webhooks/instagram`
   - Token de verificação: `META_INSTAGRAM_VERIFY_TOKEN` (só deste app)
   - Campos: `messages`, `messaging_postbacks`, `message_reactions`, `messaging_seen`, `messaging_referral`, `comments`, `live_comments`, `mentions`
5. Desautorização: `https://app.specular.com.br/api/instagram/desautorizar`
6. Exclusão de dados: `https://app.specular.com.br/api/instagram/exclusao-de-dados`
7. Privacidade, termos e site: os mesmos da seção 1.

A página onde o cliente conecta é `https://app.specular.com.br/configuracoes/integracoes/canais` (cartão do Instagram, **Conectar com a Meta**), e as conversas ficam em `https://app.specular.com.br/instagram`.

### Variáveis na Vercel

| Variável | Para quê |
| --- | --- |
| `META_INSTAGRAM_APP_ID` e `META_INSTAGRAM_APP_SECRET` | O app próprio. O segredo confere a assinatura do webhook e dos pedidos de desautorização e de exclusão |
| `META_INSTAGRAM_CONFIG_ID` | Liga o login unificado |
| `META_INSTAGRAM_VERIFY_TOKEN` | A verificação do webhook em `/api/webhooks/instagram`. Precisa estar na Vercel antes de verificar o webhook no painel |

Com as três primeiras, o retorno do login do Instagram passa a ser o endereço próprio. As rotas do Instagram só aceitam o que o app do Instagram assinou; as do WhatsApp continuam como estavam.

### Comentários, lives e menções (2026-12-13)

Para pedir `instagram_manage_comments`, a configuração do login e o webhook do app do Instagram precisam de:

- Permissões na configuração: `instagram_basic`, `instagram_manage_messages` e `instagram_manage_comments`.
- Campos do webhook: os de mensagem (acima) e `comments`, `live_comments` e `mentions`.

O que o sistema faz:

- **Assinatura**: ao conectar, a conta é inscrita em todos os campos. Se a Meta recusar os de comentário (configuração sem a permissão), a conexão segue só com mensagens.
- **Webhook** (`/api/webhooks/instagram`): `comments`, `live_comments` e `mentions` disparam as automações da equipe. O que a própria conta comenta fica de fora, e cada entrega só vale uma vez.
- **Automações**, grupo Instagram: os gatilhos **Mensagem no Instagram**, **Comentário no Instagram**, **Comentário em live** e **Menção no Instagram** (todos com filtro por palavra) e as ações **Responder no Instagram** (direct), **Responder comentário** (pública) e **Resposta privada ao comentário** (direct preso ao comentário). A execução é imediata, na chegada do webhook.
- **Tela** `https://app.specular.com.br/instagram/comentarios`: lista as transmissões no ar e as publicações, busca os comentários por `GET /{ig-media-id}/comments` na hora (não depende do webhook, que a Meta pode não mandar antes de aprovar) e responde em público (`POST /{ig-comment-id}/replies`) ou em privado (`POST /{ig-id}/messages` com `recipient.comment_id`).
- **Regras da resposta privada**, conferidas antes de chamar a Meta: uma por comentário, até sete dias depois do comentário, e em live só enquanto a transmissão está no ar. O registro de quem já recebeu fica no Redis, por oito dias.

O que não existe: ocultar ou apagar comentário, e a imagem das publicações na tela (a prévia da Meta mora num domínio que a política de conteúdo não carrega).

### O que o sistema faz

- **Botão**: Configurações, Integrações, Canais, Instagram, **Conectar com a Meta**. A pessoa entra com o Instagram ou com o Facebook, **sem precisar de Página**.
- Troca o código no servidor e lê as contas por `GET /me/assigned_instagram_accounts`.
- Inscreve a conta com `POST /{ig-account-id}/subscribed_apps` em todos os campos acima. Falhou a inscrição, a conexão não é salva.
- Envia e lê perfis por `graph.facebook.com`, como o login unificado exige.
- Uma conta do Instagram por equipe: se a pessoa compartilhar várias no login, entra a primeira.

### Vídeo da análise (`instagram_manage_messages`)

1. Login pela Meta e permissões concedidas.
2. Uma automação respondendo em até 30 segundos.
3. **Passar para humano**: o passo da automação tira a conversa do robô, avisa a equipe e a pessoa responde pela caixa de entrada.
4. Uma mensagem apagada pelo contato não aparece como nova.

## 4. Passar para humano

- Passo novo nas automações: **Passar para humano**, com mensagem opcional para o contato, motivo e quem avisar.
- A conversa ganha o selo **Com atendente** e as automações param de responder nela.
- Responder à mão pela caixa de entrada também assume a conversa.
- No menu da conversa: **Assumir o atendimento** e **Devolver para a automação**.

## 5. Pendências

- [ ] Razão social, CNPJ e endereço (`src/lib/company.ts`). Aparecem no rodapé das páginas legais e no site.
- [x] App do WhatsApp criado; `META_APP_ID`, `META_APP_SECRET`, `META_WHATSAPP_CONFIG_ID` (o cadastro de coexistência) e `META_VERIFY_TOKEN` na Vercel em produção (2026-12-11).
- [ ] App do Instagram criado; `META_INSTAGRAM_APP_ID`, `META_INSTAGRAM_APP_SECRET`, `META_INSTAGRAM_CONFIG_ID` e `META_INSTAGRAM_VERIFY_TOKEN` na Vercel em produção.
- [x] Comentários, lives e menções do Instagram no sistema (2026-12-13). Falta testar com uma conta real, quando o app existir.
- [x] Usuário de teste do revisor: `npm run meta:reviewer`.
- [ ] Verificação da empresa e cadastro como Tech Provider.
- [ ] Gravar os vídeos, um por permissão.

## 6. Pontos que a documentação da Meta não fecha

- A Meta já tem o **cadastro incorporado v5** (20 de outubro de 2026), com coexistência ligada por padrão. O sistema usa a v4, como pedido, e já lê o evento das duas versões. Para trocar, basta mudar o `extras` em `use-embedded-signup.ts`.
- Não há documentação atual do callback de desautorização para tokens de usuário do sistema. Por isso o sistema também escuta `business_integration_uninstall` e `account_update`.
- O `user_id` que chega na exclusão de dados é o da pessoa no Facebook. Com token de usuário do sistema, ele pode não bater com o guardado. Nesse caso a página de status diz que não havia nada guardado, e a pessoa ainda tem o caminho por e-mail descrito em `/exclusao-de-dados`.
- Para responder no Instagram depois de 24 horas é preciso o recurso **Human Agent**, com análise própria. Ainda não está pedido.
