# Roteiro

Data: 18/12/2026. O que vem a seguir, o que é dívida conhecida e o que depende de decisão. Cada item tem uma issue no GitHub, onde fica o acompanhamento; este documento dá a visão de conjunto.

## Marcos

| Marco                         | Objetivo                                                                 | Situação      |
| ----------------------------- | ------------------------------------------------------------------------ | ------------- |
| **v0.1 — Produção**           | Sistema completo no ar: painel, API, app por APK, e-mail transacional    | ✅ Entregue   |
| **Uso oficial**               | Pareceres jurídico e contábil, aviso de privacidade revisado             | 🟡 Depende do responsável |
| **Operação madura**           | CI, backup agendado com cópia externa, monitoramento e alertas           | 📋 Planejado  |
| **App 1.1**                   | Lembretes no celular, testes automatizados do app, publicação na Play Store | 📋 Planejado |

## Uso oficial (depende do responsável)

| Item                                                                 | Por quê                                                                                                   |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Parecer jurídico sobre a Portaria 671 e a idoneidade do registro     | A FAQ do MTE não diz se a Portaria 671 obriga o empregador doméstico (LC 150, art. 12; CLT só subsidiária) |
| Validação das regras de cálculo com contador                         | Compensação, limite de horas extras, intervalo acima de 6 h e a transição da EC 141/2026 (8h24 em 5 dias)  |
| Revisão do aviso de privacidade com o encarregado (DPO)              | O texto versionado está em `packages/shared/src/dominio/privacidade.ts`                                   |
| Integração com REP-P certificado (se o parecer exigir)               | O registrador já está isolado para receber um adaptador; nada está simulado ([ADR-012](adr/ADR-012-registrador-isolado-sem-rep-p.md)) |

## Operação madura

| Item                                              | Por quê                                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Integração contínua no GitHub Actions             | Hoje a verificação é local; o PR precisa mostrar o resultado de `verificar`, `typecheck` e `test` |
| Backup lógico agendado com cópia fora do provedor | O script cifrado e o teste de restauração existem, mas não estão agendados em produção      |
| Monitoramento externo e alertas                   | Avisar quando `/api/health/ready` falhar ou o relógio sair do limite                        |
| Atualização automática de dependências            | Dependabot semanal, com a mesma verificação dos PRs                                         |
| Rodar os testes de ponta a ponta do painel        | Os fluxos do Playwright não rodaram depois da reorganização do painel por tarefas           |

## App 1.1

| Item                                        | Por quê                                                                                 |
| ------------------------------------------- | --------------------------------------------------------------------------------------- |
| Lembretes de marcação no celular            | Os lembretes usavam Web Push, que o app nativo não recebe; caminho: `expo-notifications` e FCM |
| Testes automatizados do app                 | Hoje o app tem typecheck e lint, mas nenhum teste de tela ou de lógica                 |
| Publicação na Google Play                   | Atualização automática e instalação sem "fontes desconhecidas"                         |

## Decisões de negócio em aberto

| Decisão                                         | Contexto                                                                                                     |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Janela da marcação sem internet                 | Hoje vale a hora do toque até 72 h para trás, sempre com ocorrência. Reduzir a janela ou exigir aprovação é escolha do produto ([ADR-010](adr/ADR-010-marcacao-sem-internet.md)) |
| Provedor de mapas                               | O painel usa os mapas públicos do OpenStreetMap; com volume alto, a política de uso pede um provedor próprio |
| Versão para iPhone                              | O app é só Android; o Expo permite gerar a versão iOS, mas exige conta de desenvolvedor da Apple            |
