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
| Cadastros | `/employer` `PUT /employer/punch-rule` (`{ requirePresence }`) `/employees` `/job-roles` `/contracts/:id/end` `/locations` `/locations/:id/geofences` `/employee-locations/:id/revoke` `/schedules` `/holidays` |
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
