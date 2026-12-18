# Implantação em produção

Data: 18/12/2026. Como o PontoNexo está publicado e como publicar uma versão nova. Valores de variáveis e chaves **não** entram neste documento: ficam só no painel do provedor.

## 1. Visão geral

```mermaid
flowchart LR
  subgraph Celular
    APK[App PontoNexo<br/>APK · EAS Build]
  end
  subgraph Navegador
    NAV[Painel do empregador]
  end
  subgraph Railway[Railway · projeto Ponto Nexo · production]
    WEB["@pontonexo/web<br/>Next.js"]
    API["@pontonexo/api<br/>NestJS"]
    PG[(PostgreSQL<br/>rede privada)]
  end
  BREVO[Brevo<br/>API de e-mail]

  NAV -- HTTPS --> WEB
  WEB -- "/api/* pela rede privada" --> API
  APK -- HTTPS --> API
  API --> PG
  API --> BREVO
```

| Componente | Endereço                                        | Observação                                                          |
| ---------- | ----------------------------------------------- | ------------------------------------------------------------------- |
| Painel     | https://pontonexo.j4gtecnologia.com.br          | Encaminha `/api/*` para a API pela rede privada do Railway          |
| API        | https://api.pontonexo.j4gtecnologia.com.br/api  | Usada diretamente pelo aplicativo                                   |
| Banco      | PostgreSQL do Railway                           | Sem URL pública; só a API acessa                                    |

Os domínios estão na zona DNS do Registro.br, com registros CNAME para o Railway e TXT de verificação. O certificado HTTPS é emitido pelo Railway.

## 2. Serviços

| Serviço           | Build                                     | Início                                           | Verificação de saúde |
| ----------------- | ----------------------------------------- | ------------------------------------------------ | -------------------- |
| `@pontonexo/api`  | `pnpm --filter @pontonexo/api... build`   | `pnpm --filter @pontonexo/api start:prod`        | `/api/health`        |
| `@pontonexo/web`  | `pnpm --filter @pontonexo/web... build`   | `pnpm --filter @pontonexo/web start`             | `/entrar`            |

- `start:prod` aplica as migrações pendentes (`dist/db/migrate.js`, com o papel dono) e depois sobe a API.
- Cada serviço só é republicado quando mudam os caminhos que ele observa: `apps/<serviço>/**`, `packages/shared/**` e `pnpm-lock.yaml`. Mudança só em `docs/` não republica nada.
- Reinício automático em falha, até 5 tentativas.
- O Railway não aceita mais configuração por arquivo (`railway.json`): build, início e saúde estão gravados na configuração de cada serviço.

## 3. Variáveis

Nomes e finalidade. Os valores ficam no Railway; as chaves são geradas por `pnpm chaves:gerar` e guardadas num cofre.

**API**

| Variável                               | Finalidade                                                                      |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| `NODE_ENV=production`, `TZ`, `PORT`    | Ambiente, fuso do processo e porta interna                                      |
| `DATABASE_OWNER_URL`                   | Papel dono do banco, só para migrações                                          |
| `DATABASE_URL`                         | Papel `pontonexo_app` (sujeito a RLS, sem `UPDATE`/`DELETE` nos registros)      |
| `APP_DB_USER`, `APP_DB_PASSWORD`       | Criação do papel da aplicação na primeira migração                              |
| `WEB_ORIGIN`                           | Origem do painel (uma só), usada em CORS e nos links de e-mail                  |
| `COOKIE_SECURE=true`, `TRUST_PROXY=true` | Cookie só em HTTPS; IP real atrás do proxy do Railway                         |
| `RECEIPT_SIGNING_KEY`, `RECEIPT_KEY_ID` | Chave Ed25519 dos comprovantes e o identificador da chave                      |
| `APP_ENCRYPTION_KEY`                   | AES-256-GCM dos segredos guardados no banco                                     |
| `VAPID_*`                              | Notificações do navegador                                                       |
| `MAIL_PROVIDER=brevo`, `BREVO_API_KEY`, `MAIL_FROM` | E-mail transacional pela API do Brevo                              |

**Painel**

| Variável                | Finalidade                                                       |
| ----------------------- | ---------------------------------------------------------------- |
| `NODE_ENV`, `TZ`        | Ambiente e fuso                                                  |
| `API_INTERNAL_URL`      | Endereço da API na rede privada do Railway, porta interna         |
| `NEXT_PUBLIC_APK_URL`   | Opcional: botão "Baixar o aplicativo" para quem entra como funcionário |

> Trocar a chave de assinatura dos comprovantes exige um `RECEIPT_KEY_ID` novo, para os comprovantes antigos continuarem verificáveis.

## 4. E-mail

O Railway bloqueia SMTP nos planos de entrada, então a produção usa a API HTTPS do Brevo.

- Domínio autenticado no Brevo, com SPF, DKIM (dois registros) e DMARC no DNS.
- Remetente `PontoNexo <nao-responda@…>`, confirmado no Brevo.
- Chave de API restrita a e-mails transacionais.
- O modelo dos e-mails (`apps/api/src/common/email-template.ts`) é resistente ao modo escuro do Gmail: a faixa da marca e o botão mantêm as cores.

## 5. Aplicativo

- Gerado no EAS Build, perfil `preview` (APK de distribuição interna) ou `production` (sobe o `versionCode` sozinho). Ver [07-teste-em-celular.md](07-teste-em-celular.md#3-gerar-o-apk-de-produção-eas-build).
- `EXPO_PUBLIC_API_URL` aponta para a API em HTTPS (definido em `apps/mobile/eas.json`).
- O pacote `@pontonexo/shared` é compilado no próprio build (`eas-build-post-install`), porque o `dist/` não é versionado.
- Cada APK novo precisa de `versionCode` maior que o anterior para instalar por cima sem perder o login.
- A chave de assinatura do app fica na conta Expo. Perder o acesso à conta impede atualizar o app instalado.

## 6. Rotina de publicação

1. Branch a partir da `main` (`tipo/assunto`), commits em Conventional Commits.
2. Verificação local, uma de cada vez: `pnpm verificar:codigo`, `pnpm typecheck`, `pnpm test`.
3. Pull request com o modelo do repositório; a CI no GitHub Actions roda a verificação, o build e os testes de integração.
4. Com a CI verde, merge na `main`: o Railway publica a API e o painel que tiverem mudado.
5. Acompanhar o deploy até `SUCCESS` e conferir `GET /api/health/ready`.
6. Se o app mudou: gerar um APK novo e distribuir o link.

Clicar em "Deploy" no painel do Railway também republica a partir da `main`. Código que ainda não está na `main` volta atrás nesse caso.

## 7. Operação contínua

| Tema         | Como                                                                                                       |
| ------------ | ---------------------------------------------------------------------------------------------------------- |
| Saúde        | `GET /api/health/ready` confere banco e relógio; a verificação do Railway usa `/api/health`               |
| Hora oficial | Monitor SNTP contra o NTP.br; defasagem acima do limite abre incidente e marca as marcações                |
| Backup       | O banco fica num volume do Railway. O backup lógico cifrado (`scripts/backup.sh`) com cópia fora do provedor e o teste mensal (`scripts/testar-restauracao.sh`) **ainda não estão agendados em produção** (ver o [roteiro](09-roteiro.md)) |
| Logs         | JSON em produção, sem CPF, coordenadas, senhas ou tokens                                                    |
| Documentação interativa da API | Desligada em produção; o contrato fica em [`openapi.json`](openapi.json)                 |
