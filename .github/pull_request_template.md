## O que muda

<!-- Resumo objetivo da mudança. -->

## Por quê

<!-- Issue ou ADR relacionada. Ex.: Fecha #12 · ADR-011 -->

## Como foi testado

- [ ] `pnpm verificar:codigo`
- [ ] `pnpm typecheck`
- [ ] `pnpm test` (unitários do `shared` e integração da API com banco real)
- [ ] `pnpm test:e2e` (quando muda fluxo do painel)
- [ ] Testado no aplicativo (Expo Go ou APK), quando muda o app

## Impacto

- [ ] Muda contrato da API: `docs/openapi.json` gerado de novo e app/painel conferidos
- [ ] Tem migração de banco: aditiva e compatível com a versão anterior
- [ ] Muda o aplicativo: precisa de APK novo (`versionCode` maior)
- [ ] Muda cálculo da jornada, registro ou documento legal: base legal citada
- [ ] Dependência nova: nome, versão, finalidade e justificativa abaixo

## Documentação

- [ ] Documento em `docs/` e ADR atualizados quando a mudança altera como algo funciona
- [ ] Linha no `CHANGELOG.md`

## Segurança e dados pessoais

- [ ] Nenhum dado pessoal em log, erro ou métrica
- [ ] Nenhum segredo no código
- [ ] Nenhuma rota que altere ou apague marcação original
