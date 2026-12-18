# API

Documentação interativa em `/api/docs` e JSON em `/api/docs/json` (gerada dos schemas Zod; só fora de produção). Cópia estática: `docs/openapi.json` (`pnpm --filter @pontonexo/api openapi`).

Autenticação:
- **Painel (navegador):** cookie `pn_session` (HttpOnly) + cabeçalho `x-csrf-token` (valor do cookie `pn_csrf`) em POST/PUT/DELETE.
- **Aplicativo do funcionário:** `POST /auth/login` com `{ email, password, client: "app" }` devolve `{ ok, token, expiresAt }` (sessão de 30 dias, sem cookie). As demais chamadas levam `Authorization: Bearer <token>`, sem cabeçalho anti-CSRF. `POST /auth/logout` revoga o token.

Erros: `{ statusCode, code, message, fields? }`.

| Área | Rotas principais |
|---|---|
| Autenticação | `POST /auth/signup` `login` `logout` `password/forgot` `password/reset` `password/change` · `GET /auth/me` `sessions` |
| Hora | `GET /time` · `GET /time/checks` · `GET /health` `/health/ready` |
| Funcionário | `GET /me/punch-context` · `POST /me/punches` · `GET /me/punches?month` `/me/receipts/:id` `/me/timesheet?month` `/me/timesheet/document?from&to` (espelho em HTML A4, até 62 dias) `/me/corrections` `/me/closings` `/me/data-export` |
| Cadastros | `/employer` `PUT /employer/punch-rule` (`{ requirePresence }`) `/employees` `/job-roles` `/contracts/:id/end` `/locations` `/locations/:id/geofences` `/employee-locations/:id/revoke` `/schedules` `POST /schedules/:id/revise` `/holidays` |
| Registro | `GET /punches` `/punches/:id/receipt` `/punches/integrity` `/alerts` · `POST /alerts/:id/review` · público `GET /receipts/verify/:code` |
| Tratamento | `POST /corrections` `/corrections/:id/decide` `/corrections/:id/cancel` · `GET /timesheets/:employeeId?month` · `/closings` `/closings/:id/reopen` `/closings/:id/snapshot` · `GET /closings/summary?month` · `POST /closings/batch` |
| Governança | `/dashboard` `/dashboard/badges` `/audit` `/audit/verify` `/incidents` `/settings/retention` `/integrations` `/data-requests` `/exports/punches.csv` `/exports/timesheet.csv` `/exports/summary.csv?month` `/exports/employer.json` |

## Regra de presença no local (17/12/2026)

- `PUT /employer/punch-rule` com `{ "requirePresence": true | false }` (permissão `employer.write`). `GET /employer` e `GET /me/punch-context` devolvem `requirePresence`. Padrão: `false` (aceita fora da área com justificativa; migração 0013).

## Marcação sem internet: hora do toque

- `POST /me/punches` com `offline: true` aceita `deviceClockOffsetMs` (servidor − aparelho, em ms, medido pelo app quando estava online; até ±7 dias).
- A hora oficial (`serverTime`) passa a ser `deviceTime + deviceClockOffsetMs`, se ficar entre a marcação anterior + 30 s e o recebimento (no máximo 72 h antes). Fora disso, vale o recebimento.
- `receivedAt` (marcação e `PunchView`) e `receivedLocalTime` (comprovante) guardam quando o servidor recebeu. `received_at` entra no hash encadeado só quando existe, então as marcações antigas continuam válidas.
- Com a regra ligada, `POST /me/punches` responde **422** quando:
  - `LOCATION_NOT_ALLOWED`: sem local ou local não autorizado ao funcionário;
  - `OUTSIDE_AREA`: fora da área, sinal fraco demais, GPS indisponível ou negado num local com área. O corpo traz `geoStatus`, `distanceM`, `radiusM` e `accuracyM`.
- A recusa fica na auditoria (`punch.rejected`). Local do tipo viagem e local sem área não são conferidos.

## Espelho de ponto em documento (17/12/2026)

- `GET /me/timesheet/document?from=AAAA-MM-DD&to=AAAA-MM-DD` (funcionário) e `GET /timesheets/:employeeId/document?from&to` (empregador) devolvem o espelho de ponto do período em HTML A4 (`text/html`), de 1 a 62 dias. O período pode atravessar meses.
- Conteúdo (Portaria MTP 671/2021, art. 84): logo do PontoNexo (`src/modules/tratamento/marca.ts`, gerado de `brand/svg/logo-horizontal`); período, data de emissão e fuso; empregador doméstico (nome, CPF, natureza, local de prestação do serviço); trabalhador (nome, CPF, função, data de admissão); contrato (regime, jornada semanal, compensação, horário contratual); marcações por dia em pares Entrada/Saída com o NSR de cada uma (I = incluída, D = desconsiderada); jornada com o acréscimo da hora noturna reduzida, noturno, extra e débito; 12 totais; marcações tratadas com tipo, motivo e quem aprovou; fechamento e ciência; declaração de conferência, local e data e assinaturas; base legal no rodapé.
- O painel (Espelho por funcionário › "Espelho para imprimir") abre o mesmo documento do mês; o antigo layout de impressão do painel foi removido.
- O app transforma o HTML em PDF no celular (`expo-print`) para compartilhar (`expo-sharing`) ou imprimir; o nome do arquivo é `espelho-ponto-<nome>-<período>.pdf` (`expo-file-system`).

## Documentos do empregador (18/12/2026)

Todas as rotas pedem `from` e `to` (AAAA-MM-DD, de 1 a 62 dias) e aceitam `employeeId`; sem ele, saem todos os funcionários ativos. Respondem com o cabeçalho `Content-Security-Policy` de documento (sem scripts).
- `GET /documents/timesheets` (`timesheets.read`): espelho de ponto em HTML A4, um funcionário por folha.
- `GET /documents/punches` (`punches.read`): relatório de marcações em HTML A4 paisagem: NSR, data e hora, tipo, local, distância e precisão, origem (online ou sem internet, com a hora de recebimento), situação (válida ou desconsiderada), código do comprovante, justificativa e ocorrências; depois as marcações incluídas por ajuste e a verificação da cadeia de integridade.
- `GET /documents/receipts.pdf` (`punches.read`): comprovantes assinados do período num PDF, um por página, com o logo. Até 400 comprovantes por arquivo (acima disso, 422 `TOO_MANY`).
- `GET /documents/agreements/:employeeId` (`employees.read`): acordo escrito do contrato (compensação ou banco de horas da LC 150, art. 2º; 12x36, art. 10; viagem, art. 11; redução do intervalo, art. 13), preenchido com os dados do contrato, com assinaturas e duas testemunhas. 422 `NO_CONTRACT` sem contrato e `NO_AGREEMENT` quando o contrato não tem nada que exija acordo escrito.
- `GET /dashboard` passou a trazer, por funcionário, `expectedStart` e `last` (última marcação com local, distância e se foi sem internet); nas últimas marcações, `locationName`, `distanceM`, `offline` e `justification`; e `awaitingAcknowledgement` (meses fechados sem a ciência do funcionário).

## Ajuste aprovado e alteração de escala (18/12/2026)

- `GET /me/punch-context` traz `includedToday`: as marcações incluídas por ajuste aprovado no dia (ou na jornada aberta), como `{ id, type, time }`. Aprovar uma inclusão (`POST /corrections/:id/decide`) recalcula a jornada aberta, então `state` e `allowedNext` já refletem a entrada incluída.
- `POST /schedules/:id/revise` (`schedules.write`) recebe o mesmo corpo da criação de escala mais `validFrom` (AAAA-MM-DD). Cria a versão nova, move as atribuições a partir da data, arquiva a antiga e devolve `{ id, employeesMoved }`. Responde 409 `CLOSED_MONTH` se a data cair num mês fechado e 422 para escala sem dias de trabalho ou fora da EC 141.

