# ADR-001 — Monorepo pnpm com contratos e regras compartilhados

- **Situação:** Aceita
- **Data:** 19/10/2026

## Contexto

A API, o painel e, depois, o aplicativo precisam das mesmas regras: a sequência das marcações, o cálculo da jornada, a distância até o local, os limites da EC 141/2026 e o formato de cada requisição. Duplicar essas regras em três lugares faria o app aceitar o que a API recusa.

## Decisão

Um monorepo com pnpm workspaces (`apps/api`, `apps/web`, `apps/mobile`, `packages/shared`). O pacote `@pontonexo/shared` concentra:

- **contratos** em Zod (`src/contratos`), usados na validação da API, nos formulários e na geração do OpenAPI;
- **regras de domínio puras** (`src/dominio`): jornada, sequência, área do local, EC 141, feriados e tempo, sem dependência de framework e com testes unitários.

## Alternativas consideradas

| Alternativa | Por que não |
| ----------- | ----------- |
| Repositórios separados | Versões descasadas entre app e API; mudança de contrato em vários PRs. |
| Regras só na API | O app não conseguiria conferir a área nem orientar o próximo passo sem internet. |
| Turborepo | O volume do projeto não justifica outra ferramenta; os scripts do pnpm bastam. |

## Consequências

- Uma mudança de contrato aparece no typecheck dos três apps no mesmo PR.
- O `shared` precisa ser compilado antes dos apps (`pnpm build:shared`; no EAS, `eas-build-post-install`).
- Regra de domínio nova vai para `packages/shared/src/dominio` com teste unitário.
