# Como contribuir

Este guia resume o fluxo de trabalho do PontoNexo. As decisões de arquitetura estão nas [ADRs](docs/adr/README.md), e o mapa de toda a documentação está em [docs/README.md](docs/README.md).

## Antes de escrever código

1. **Issue.** Todo trabalho nasce de uma issue (defeito, funcionalidade ou tarefa técnica), com os critérios de aceite.
2. **Decisão registrada.** Mudança estrutural vira ADR em [docs/adr](docs/adr/README.md), a partir do [modelo](docs/adr/_modelo.md). Não reabra ADR aceita sem motivo novo.
3. **Regra trabalhista.** Mudança que afeta o cálculo da jornada, o registro ou os documentos legais precisa citar a base legal em [docs/02-conformidade-trabalhista.md](docs/02-conformidade-trabalhista.md) e passar por validação antes do uso oficial.

## Ambiente

```bash
pnpm install
pnpm chaves:gerar
pnpm infra:up
pnpm build:shared && pnpm db:migrate && pnpm db:seed
pnpm dev            # API :5570 e painel :5571
pnpm dev:mobile     # aplicativo no Expo Go
```

Detalhes em [docs/05-operacao.md](docs/05-operacao.md) e [docs/07-teste-em-celular.md](docs/07-teste-em-celular.md).

## Regras do código

- **TypeScript estrito:** sem `any`, sem `@ts-ignore`, sem asserção de tipo onde dá para tipar. O `scripts/verificar-codigo.mjs` barra o que for proibido.
- **Contratos e regras no `shared`:** formato de requisição em `packages/shared/src/contratos` (Zod); regra de domínio pura em `packages/shared/src/dominio`, com teste unitário ([ADR-001](docs/adr/ADR-001-monorepo-e-contratos-compartilhados.md)).
- **Registros imutáveis:** nenhuma rota altera ou apaga marcação. Correção é tratamento, com a regra das duas partes ([ADR-004](docs/adr/ADR-004-registros-imutaveis-e-tratamentos.md)).
- **Só o `registrador` grava marcações** ([ADR-012](docs/adr/ADR-012-registrador-isolado-sem-rep-p.md)).
- **Isolamento:** toda tabela com `employer_id` tem RLS, e o acesso passa pelo contexto do empregador ([ADR-003](docs/adr/ADR-003-isolamento-por-rls.md)).
- **Migrações aditivas,** compatíveis com a versão anterior da API: a produção aplica as migrações no início do serviço.
- **Dados pessoais:** nunca em log, mensagem de erro ou métrica (CPF, e-mail, coordenadas, token, senha).
- **Interface:** segue o [guia de interface](docs/06-interface.md): cantos de 8 px, sem degradê, status em texto colorido, sem pontos de status.
- **Dependência nova:** só com nome, versão, finalidade e justificativa no PR.

## Testes

| Nível      | Quando                                        | Comando                          |
| ---------- | --------------------------------------------- | -------------------------------- |
| Unitário   | Regra de domínio em `packages/shared`         | `pnpm --filter @pontonexo/shared test` |
| Integração | Rota, banco, RLS, sequência, tratamento       | `pnpm --filter @pontonexo/api test`    |
| Ponta a ponta | Fluxo do painel no navegador               | `pnpm test:e2e`                  |

Antes de abrir o PR, rode a verificação **uma etapa de cada vez**:

```bash
pnpm verificar:codigo
pnpm typecheck
pnpm test
```

Mudou uma rota? Gere o contrato de novo com `pnpm --filter @pontonexo/api openapi` e versione o `docs/openapi.json`.

## Branches e commits

- **Branch:** `tipo/descricao-curta` a partir da `main` (ex.: `feat/lembretes-no-app`, `fix/jornada-apos-ajuste`).
- **Commits:** [Conventional Commits](https://www.conventionalcommits.org/pt-br/), em português, com escopo quando fizer sentido:
  - `feat(app): lembrete de saída no celular`
  - `fix(registrador): recusar marcação repetida em menos de 30 s`
  - `docs(adr): ADR-016 notificações no app`
  - `chore(deps): atualizar drizzle-orm`

## Pull requests

- Use o modelo de PR: o que mudou, por quê, como foi testado e o impacto em contrato, banco e app.
- A CI ([`ci.yml`](.github/workflows/ci.yml)) precisa estar verde antes do merge: ela repete a verificação acima, o build da API e do painel e os testes de integração num PostgreSQL real.
- O merge na `main` publica a API e o painel em produção ([docs/08-implantacao.md](docs/08-implantacao.md)). Mudança no app exige um APK novo com `versionCode` maior.
- Documentação atualizada no mesmo PR quando a mudança altera como algo funciona, e uma linha no [CHANGELOG](CHANGELOG.md).
