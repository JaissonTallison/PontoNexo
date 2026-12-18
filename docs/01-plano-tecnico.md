# PontoNexo — plano técnico

Data: 19/10/2026. Documento vivo: cada decisão nova entra aqui com a data.

## 1. Ambiente encontrado

- Pasta do projeto vazia, sem stack definida. Máquina com Node 24, pnpm 11, Docker e Playwright (Chromium em cache).
- Os demais projetos do mesmo dono usam pnpm workspaces, NestJS, Next.js, Drizzle + postgres.js, argon2 e Vitest. O PontoNexo segue o mesmo padrão para facilitar manutenção.
- Versões atuais adotadas (out/2026): NestJS 12 (pacotes só ESM, validação nativa por Standard Schema), Next.js 16 (`proxy.ts` no lugar de `middleware.ts`), React 19, Tailwind 4, Zod 4, Drizzle ORM 0.45, PostgreSQL 17, TypeScript 6.

## 2. Arquitetura

```
apps/mobile (Expo SDK 58, Android)  apps/api (NestJS 12)                PostgreSQL 17
 └─ app do funcionário (token) ──────┐ ├─ auth, sessões, permissões        ├─ RLS por empregador
apps/web  (Next.js 16)               │ │
 ├─ /app      orienta a usar o app   │ │
 ├─ /painel   empregador            ─┼─► ├─ cadastros, escalas, locais     ├─ gatilhos de imutabilidade
 └─ service worker (fila offline)    │   ├─ registrador (marcações, NSR)   └─ papel de aplicação sem
                                     │   ├─ tratamento (correções)            UPDATE/DELETE nos registros
   /api/* → reescrita para a API ────┘   ├─ espelho, fechamento, export
                                         ├─ auditoria, incidentes, LGPD
                                         └─ monitor de hora (SNTP), retenção, webhooks
packages/shared  contratos Zod (API e formulários) + regras de domínio puras (jornada, geocerca, sequência)
```

- **Mesma origem:** o Next reescreve `/api/*` para a API. O cookie de sessão é `HttpOnly`, `Secure` em produção e `SameSite=Strict`. Toda requisição que altera estado também exige o cabeçalho anti-CSRF (padrão *double submit*).
- **Registrador separado do portal.** O módulo `registrador` da API é a única parte que grava marcações. Ele foi desenhado para ser trocado por um REP-P certificado, por meio de um adaptador. O portal (cadastros, tratamento, espelho, relatórios) cumpre o papel de "programa de tratamento". Detalhes em `docs/02-conformidade-trabalhista.md`.
- **Por que não PostGIS:** as geocercas da v1 são círculos (centro + raio), e a distância é calculada pela fórmula de Haversine no domínio, com teste. PostGIS só se justifica com polígonos ou consultas espaciais em volume, que este caso não tem. Coordenadas ficam em `numeric(9,6)`.
- **Por que não particionar:** um funcionário doméstico gera cerca de 4 a 8 marcações por dia, ou seja, menos de 3 mil linhas por ano. Índices por `(employee_id, server_time)` bastam. Reavaliar acima de dezenas de milhões de linhas.

## 3. Decisões de domínio

| Tema | Decisão |
|---|---|
| Hora oficial | A hora oficial é a do servidor (UTC), no instante em que a marcação é recebida. A hora do celular é guardada apenas como evidência. Um monitor SNTP mede a defasagem do relógio do servidor contra servidores NTP configuráveis (padrão NTP.br) e grava cada medição. Defasagem acima do limite abre um incidente e marca as marcações com `clock_status = drift`. Em produção, o host precisa de chrony/NTP ativo. |
| Sequência | Validada no servidor, com bloqueio por empregador dentro da transação. Entrada → (início de intervalo → fim de intervalo)* → saída. Múltiplos intervalos são permitidos. Uma jornada aberta há mais de 20 h fica pendente de revisão, e a próxima marcação válida volta a ser a entrada. |
| Duplicidade e repetição | `client_request_id` (UUID gerado no aparelho) é único por funcionário: reenviar o mesmo pedido devolve a mesma marcação. Duas marcações com menos de 30 s de intervalo são recusadas. Há limite de requisições por usuário e por IP. |
| Localização | A posição é capturada pelo GPS do celular apenas no momento da marcação (funciona sem Wi-Fi), nunca em segundo plano. O empregador define o raio de cada local (de 2 a 5000 m; padrão 30 m) e escolhe a regra: **só dentro da área** (padrão: fora dela a marcação é recusada e o funcionário pede ajuste em Pedidos) ou **fora com justificativa** (aceita com ocorrência). A distância desconta a margem de erro do GPS (até 50 m), então raios de 2 ou 3 m são possíveis. O app recusa posição de app de localização falsa. Nunca há penalidade automática. |
| Wi-Fi | Navegadores (Android e iOS) **não expõem** SSID/BSSID a páginas web. Por isso, a v1 não usa Wi-Fi como evidência: registra apenas o tipo de conexão, quando o navegador informa. Isso está declarado na interface e na documentação. |
| Offline | Sem conexão, o app guarda a **tentativa** localmente e mostra "pendente de envio — ainda não registrada". Ao reconectar, envia a tentativa. O servidor registra pela **hora do toque**: a hora do aparelho corrigida pela diferença de relógio que o app mediu na última vez em que esteve online (`deviceClockOffsetMs`). Ela só vale entre a marcação anterior (+30 s) e o recebimento, até 72 h para trás; senão fica a hora do recebimento. A hora do recebimento fica guardada (`received_at`, coberta pelo hash), aparece no comprovante e numa ocorrência "feita sem internet" para o empregador revisar. Ajustar a hora depois exige solicitação de correção. Nada se perde em silêncio. |
| Correções | Os registros originais nunca mudam: gatilhos no banco bloqueiam `UPDATE` e `DELETE`, e o papel da aplicação não tem essas permissões. Uma correção é um **tratamento**, que pode ser inclusão, desconsideração (marcação indevida) ou abono de ausência. Cada tratamento guarda o valor anterior, o valor posterior, o motivo, o responsável e a data. **Regra das duas partes:** quem pede não decide. Se o funcionário pede, o empregador decide; se o empregador propõe, o funcionário aceita ou contesta. |
| Fechamento | O fechamento gera uma fotografia do espelho do mês, com *hash*. Mês fechado não aceita tratamento até ser reaberto, e reabrir exige motivo e fica auditado. O funcionário registra ciência. |
| Separação de dados | A jornada prevista vem das escalas com vigência, as marcações realizadas de `punch_records`, os ajustes aprovados de `treatments` e o espelho/cálculo é sempre derivado, nunca gravado por cima. |
| Integridade | Cada marcação, tratamento e evento de auditoria forma uma cadeia de *hash* SHA-256 por empregador. O comprovante é assinado com Ed25519 pela chave do servidor. **Não é ICP-Brasil nem PAdES** (ver conformidade). |

## 4. Modelo de dados (resumo)

Todas as chaves são UUID (`gen_random_uuid()`) e todos os instantes são `timestamptz` em UTC. O fuso de apresentação é o do empregador (padrão `America/Sao_Paulo`). Tabelas com `employer_id` têm RLS.

- **Identidade:** `users`, `roles`, `user_roles` (vínculo usuário × empregador × papel × funcionário), `sessions`, `password_reset_tokens`.
- **Cadastros:** `employers`, `employees`, `job_roles` (funções), `employment_contracts` (regime, carga semanal, acordos escritos, residência no local).
- **Jornada prevista:** `work_schedules`, `work_schedule_days`, `employee_schedules` (vigência), `holidays`.
- **Locais:** `work_locations`, `geofences` (vigência e raio), `employee_work_locations` (autorização com vigência).
- **Registro:** `employer_counters` (NSR), `work_sessions`, `punch_records`, `receipts`, `punch_alerts`.
- **Tratamento:** `correction_requests`, `treatments`, `monthly_closings`, `closing_acknowledgements`.
- **Governança:** `audit_events`, `incidents`, `incident_updates`, `time_sync_checks`, `integrations`, `integration_outbox`, `retention_policies`, `data_subject_requests`, `privacy_acknowledgements`.

O DDL completo está em `apps/api/src/db/schema.ts` e as migrações em `apps/api/drizzle/`. Os gatilhos, a RLS e as permissões estão na migração SQL `0001_seguranca.sql`.

## 5. Papéis

| Papel | Pode |
|---|---|
| `employer_owner` | Tudo dentro do empregador: cadastros, decidir correções, fechar e reabrir mês, retenção, LGPD. **Não edita marcações**: não existe rota para isso. |
| `employee` | Os próprios dados, pelo aplicativo: marcar ponto, histórico, comprovantes, correções, ciência, privacidade. |

Gestor delegado e contador foram retirados em 17/12/2026 (sistema simples: só empregador e funcionário). A migração `0011` desativa esses vínculos sem apagá-los, para a auditoria continuar apontando para quem fez cada ação. Para mandar o espelho ao contador, o empregador usa a exportação da Folha do mês.

## 6. API

Documentação OpenAPI gerada dos próprios schemas Zod em `/api/docs` (UI) e `/api/docs/json`. Lista de rotas em `docs/04-api.md`.

## 7. Etapas de execução

1. Fundação: monorepo, Docker, banco, migrações, RLS, gatilhos, autenticação, auditoria.
2. Cadastros: empregador, funcionários, funções, contratos, locais, geocercas, escalas, feriados.
3. Registrador: marcação, sequência, geocerca, comprovante, ocorrências, offline.
4. Tratamento: solicitações, decisões, espelho, fechamento.
5. Governança: auditoria, incidentes, monitor de hora, retenção, LGPD, exportações, webhooks, backup.
6. Interface: aplicativo do funcionário (Expo) e painel web do empregador.
7. Testes (unitários, integração com banco real, ponta a ponta) e documentação de operação.

## 8. Riscos

| Risco | Tratamento |
|---|---|
| Uso oficial sem validação jurídica | O sistema mostra o aviso "registro idôneo conforme LC 150, art. 12 — sem certificação REP-P". A conformidade precisa ser validada por advogado trabalhista antes do uso oficial (ver doc 02). |
| Exigência de REP-P certificado | Registrador isolado atrás de uma interface. A integração com um REP-P de terceiros está documentada e **não está implementada nem simulada**. |
| Celular com hora errada | A hora oficial é sempre a do servidor; a divergência vira ocorrência. |
| GPS falso (*mock location*) | Não há como detectar com certeza num navegador. É tratado como sinal inconclusivo: gera ocorrência para revisão humana, sem penalidade automática. |
| Perda de dados offline | A fila fica no armazenamento do aplicativo (AsyncStorage), guarda o usuário dono de cada tentativa, o status "pendente" é explícito e o servidor aceita o reenvio de forma idempotente. |
| Administrador alterando histórico | Gatilhos no banco, papel sem `UPDATE`/`DELETE`, regra das duas partes e auditoria encadeada. |
| Vazamento de dados pessoais | RLS, minimização (sem salário, sem biometria), logs técnicos sem coordenadas nem CPF, backups cifrados. |

## Decisões de 17/12/2026

- **App nativo para o funcionário.** A área `/app` da web foi retirada; o funcionário usa o aplicativo PontoNexo (`apps/mobile`, Expo SDK 58, Expo Router). As regras e os contratos continuam em `packages/shared`, usados pela API, pela web e pelo app.
- **Presença no local (regra do empregador).** Coluna `employers.require_presence` (padrão `true`, migração 0012) e raio mínimo de 2 m. Com a regra ligada, a API recusa a marcação fora da área (`OUTSIDE_AREA`) ou em local não autorizado (`LOCATION_NOT_ALLOWED`); o app confere antes, pelo GPS, e acompanha as leituras por até 15 s para ficar com a mais precisa. `expo-haptics` foi adicionado para a vibração de confirmação.
- **Login do app por token.** `POST /auth/login` com `client: "app"` devolve o token no corpo (sem cookie, sessão de 30 dias). O app guarda o token no armazenamento seguro do celular (`expo-secure-store`) e envia `Authorization: Bearer`. Nesse caminho não há conferência anti-CSRF, porque o navegador nunca envia esse cabeçalho sozinho; com cookie, o CSRF continua obrigatório. Sair revoga a sessão no servidor.
- **Só empregador e funcionário.** Ver a seção 5.
- **EC 141/2026 (fim da escala 6x1).** Limite semanal por data (44 h até 15/12/2026, 42 h desde 16/12/2026, 40 h a partir de 16/12/2027) e 2 folgas semanais desde 16/12/2026, em `packages/shared/src/dominio/ec141.ts`. Detalhes em `docs/02-conformidade-trabalhista.md`.
- **Painel enxuto.** Saíram do menu Auditoria, Incidentes, Integrações, Hora oficial e Usuários. A auditoria, o monitor de hora e o registro de incidentes continuam funcionando na API; só a tela saiu.


## Auditoria de 18/12/2026

**Corrigido**
- App aberto **sem internet** caía no login e não deixava marcar: agora usa a cópia de "quem sou eu" guardada no celular (`pn_me`) e a marcação vai para a fila.
- Fila sem internet não tinha dono: em celular compartilhado, a marcação de uma pessoa sairia na sessão de outra. Cada item guarda o `userId` e só é enviado pela sessão desse usuário.
- Sessão vencida durante o envio da fila marcava a marcação como "não aceita": agora ela continua na fila e sai depois do novo login.
- Sessão do app vencia em 30 dias fixos: agora renova a cada uso (30 dias sem usar).
- Espelho de ponto: marcação feita sem internet aparece com **S** e a hora em que o servidor recebeu; o documento sai com política de conteúdo própria (sem scripts, formulários ou recursos externos).
- Documentação interativa da API (`/api/docs`) desligada em produção.

**Riscos conhecidos (aceitos ou para decidir)**
- A hora do toque de uma marcação sem internet é informada pelo celular. Limites: entre a marcação anterior e o recebimento, até 72 h; sempre gera ocorrência para o empregador e aparece com S no espelho. Quem chamar a API diretamente com `offline: true` consegue escolher a hora dentro desse limite; reduzir a janela ou exigir aprovação do empregador para marcações tardias é decisão de negócio.
- Lembretes de marcação (`reminders.job.ts`) usam push da web; o app nativo ainda não recebe notificações.
- Sem testes automatizados do app (só typecheck, lint e montagem do pacote); os testes de navegador do painel não rodaram nesta rodada.
- Sem certificação REP-P (AFD/AEJ, ICP-Brasil, INPI): registro eletrônico do art. 12 da LC 150, não "ponto homologado".

## Decisões de 18/12/2026

- **Ajuste aprovado abre a jornada.** Aprovar a inclusão de uma marcação recalcula a jornada aberta (`syncOpenSession`, `registrador/jornada-aberta.ts`) a partir das marcações efetivas das últimas 20 h. O app passa a pedir o próximo passo certo e recebe as inclusões do dia em `includedToday`. Abono de ausência não mexe na jornada.
- **Alterar escala com vigência** (`POST /schedules/:id/revise`): cria uma versão nova a partir de "Vale a partir de", move as atribuições e arquiva a antiga; recusa data em mês fechado ([ADR-015](adr/ADR-015-escala-com-vigencia.md)).
- **Produção no Railway** com domínio próprio e e-mail pelo Brevo ([ADR-013](adr/ADR-013-railway-e-brevo.md), [08-implantacao.md](08-implantacao.md)).
- As decisões estruturais deste documento estão também registradas, uma por arquivo, em [`docs/adr`](adr/README.md).
