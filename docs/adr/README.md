# Decisões de arquitetura (ADRs)

Cada decisão estrutural do PontoNexo fica registrada num arquivo, com o contexto, a decisão, as alternativas e as consequências. ADR aceita não é reaberta sem um motivo novo; quando muda, uma ADR nova a substitui e a antiga fica marcada como "Substituída".

Para propor uma decisão, abra uma issue com o modelo **Decisão de arquitetura** e escreva a ADR a partir do [modelo](_modelo.md).

| ADR | Decisão | Situação | Data |
| --- | ------- | -------- | ---- |
| [ADR-001](ADR-001-monorepo-e-contratos-compartilhados.md) | Monorepo pnpm com contratos e regras compartilhados | Aceita | 19/10/2026 |
| [ADR-002](ADR-002-nestjs-drizzle-postgresql.md) | NestJS, Drizzle ORM e PostgreSQL | Aceita | 19/10/2026 |
| [ADR-003](ADR-003-isolamento-por-rls.md) | Isolamento por empregador com RLS e dois papéis de banco | Aceita | 19/10/2026 |
| [ADR-004](ADR-004-registros-imutaveis-e-tratamentos.md) | Registros imutáveis, ajustes como tratamentos e regra das duas partes | Aceita | 19/10/2026 |
| [ADR-005](ADR-005-hora-oficial-do-servidor.md) | Hora oficial do servidor com monitor SNTP | Aceita | 19/10/2026 |
| [ADR-006](ADR-006-area-do-local-sem-postgis.md) | Área do local como círculo, sem PostGIS | Aceita | 19/10/2026 |
| [ADR-007](ADR-007-app-nativo-para-o-funcionario.md) | Aplicativo nativo (Expo) para o funcionário | Aceita | 17/12/2026 |
| [ADR-008](ADR-008-login-do-app-por-token.md) | Login do aplicativo por token | Aceita | 17/12/2026 |
| [ADR-009](ADR-009-somente-empregador-e-funcionario.md) | Só dois perfis: empregador e funcionário | Aceita | 17/12/2026 |
| [ADR-010](ADR-010-marcacao-sem-internet.md) | Marcação sem internet pela hora do toque | Aceita | 17/12/2026 |
| [ADR-011](ADR-011-regra-de-presenca-configuravel.md) | Regra de onde marcar definida pelo empregador | Aceita | 17/12/2026 |
| [ADR-012](ADR-012-registrador-isolado-sem-rep-p.md) | Registrador isolado e sem certificação REP-P | Aceita | 19/10/2026 |
| [ADR-013](ADR-013-railway-e-brevo.md) | Hospedagem no Railway e e-mail pela API do Brevo | Aceita | 18/12/2026 |
| [ADR-014](ADR-014-integridade-hash-e-assinatura.md) | Cadeia de hash e comprovante assinado | Aceita | 19/10/2026 |
| [ADR-015](ADR-015-escala-com-vigencia.md) | Horários com vigência: alterar cria uma versão nova | Aceita | 18/12/2026 |
