<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="brand/svg/logo-horizontal/pontonexo-logo-horizontal-mono-branco.svg">
  <img src="brand/svg/logo-horizontal/pontonexo-logo-horizontal.svg" alt="PontoNexo" width="400">
</picture>

### Controle de jornada para o trabalho doméstico

O funcionário marca o ponto num aplicativo Android, e o empregador acompanha, aprova ajustes e fecha o mês num painel web. Os registros são imutáveis, a hora oficial é a do servidor e cada marcação gera um comprovante assinado.

[![CI](https://github.com/JaissonTallison/PontoNexo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/JaissonTallison/PontoNexo/actions/workflows/ci.yml)
![Node.js 24](https://img.shields.io/badge/Node.js-24-5FA04E?logo=nodedotjs&logoColor=white)
![TypeScript 6](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![NestJS 12](https://img.shields.io/badge/NestJS-12-E0234E?logo=nestjs&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![pnpm 11](https://img.shields.io/badge/pnpm-11-F69220?logo=pnpm&logoColor=white)
![Licença](https://img.shields.io/badge/licen%C3%A7a-propriet%C3%A1ria-000F4B)

[Mapa da documentação](docs/README.md) ·
[Arquitetura](docs/01-plano-tecnico.md) ·
[Decisões (ADRs)](docs/adr/README.md) ·
[Conformidade trabalhista](docs/02-conformidade-trabalhista.md) ·
[LGPD](docs/03-lgpd.md) ·
[API](docs/04-api.md) ·
[Como contribuir](CONTRIBUTING.md)

</div>

---

> [!IMPORTANT]
> **Registro eletrônico de jornada conforme a LC 150/2015, art. 12, sem certificação REP-P.** O PontoNexo não é "ponto homologado" (Portaria MTP 671/2021) e não deve ser declarado apto ao uso oficial antes de validação jurídica. Veja a [análise de conformidade](docs/02-conformidade-trabalhista.md).

## Sumário

- [Visão geral](#visão-geral)
- [Situação do projeto](#situação-do-projeto)
- [Funcionalidades](#funcionalidades)
- [Arquitetura](#arquitetura)
- [Módulos da API](#módulos-da-api)
- [Stack tecnológica](#stack-tecnológica)
- [Começando](#começando)
- [Qualidade e testes](#qualidade-e-testes)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Produção](#produção)
- [Documentação](#documentação)
- [Contribuição, segurança e licença](#contribuição-segurança-e-licença)

## Visão geral

O **PontoNexo** registra a jornada de empregados domésticos, conforme a LC 150/2015 e a EC 141/2026 (fim da escala 6x1). O sistema tem dois perfis, e cada um usa a sua ferramenta:

| Perfil          | Onde                          | O que faz                                                                                                                               |
| --------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Funcionário** | Aplicativo Android (Expo)     | Marca entrada, pausa, retorno e saída; vê o histórico e os comprovantes; pede ajustes; gera o espelho em PDF; registra ciência do mês. |
| **Empregador**  | Painel web (Next.js)          | Cadastra funcionários, horários e locais; decide pedidos de ajuste; acompanha o dia; fecha o mês; emite documentos.                      |

**Princípios que o sistema garante:**

| Princípio                     | Como é garantido                                                                                                                                                  |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Registro imutável             | Gatilhos no banco bloqueiam `UPDATE` e `DELETE` nas marcações, e o papel da aplicação nem tem essas permissões ([ADR-004](docs/adr/ADR-004-registros-imutaveis-e-tratamentos.md)) |
| Hora oficial do servidor      | A marcação vale pela hora do servidor; a hora do celular fica como evidência; um monitor SNTP mede a defasagem ([ADR-005](docs/adr/ADR-005-hora-oficial-do-servidor.md)) |
| Quem pede não decide          | Ajuste pedido pelo funcionário é decidido pelo empregador, e o contrário também ([ADR-004](docs/adr/ADR-004-registros-imutaveis-e-tratamentos.md))                 |
| Isolamento por empregador     | Row-Level Security em toda tabela com `employer_id` ([ADR-003](docs/adr/ADR-003-isolamento-por-rls.md))                                                             |
| Integridade verificável       | Cadeia de hash SHA-256 por empregador e comprovante assinado com Ed25519, verificável por código público                                                          |
| Nada se perde sem internet    | O app guarda a tentativa, envia quando a conexão volta e o servidor registra pela hora do toque ([ADR-010](docs/adr/ADR-010-marcacao-sem-internet.md))              |
| Dado pessoal mínimo           | Sem salário, foto ou biometria; posição GPS só no toque de marcar; logs sem CPF nem coordenadas ([LGPD](docs/03-lgpd.md))                                         |

## Situação do projeto

| Etapa                                         | Situação          | Entregas                                                                                                         |
| --------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------- |
| Fundação                                      | ✅ Concluída      | Monorepo, banco com RLS e gatilhos, autenticação, auditoria encadeada                                            |
| Cadastros                                     | ✅ Concluída      | Empregador, funcionários, contratos, funções, horários com vigência, feriados, locais com área no mapa          |
| Registrador                                   | ✅ Concluída      | Marcação com sequência validada, área do local, comprovante assinado, ocorrências, marcação sem internet         |
| Tratamento                                    | ✅ Concluída      | Pedidos de ajuste (regra das duas partes), espelho de ponto, fechamento do mês com ciência                       |
| Governança                                    | ✅ Concluída      | Auditoria, incidentes, monitor de hora, retenção, LGPD, exportações, backup cifrado com teste de restauração    |
| Aplicativo do funcionário                     | ✅ Concluída      | App nativo Android (Expo SDK 58), distribuído por APK                                                            |
| Produção                                      | ✅ No ar          | API e painel no Railway com domínio próprio e HTTPS; e-mail transacional pelo Brevo                              |
| Validação jurídica                            | 🟡 Pendente       | Parecer sobre a Portaria 671 e a idoneidade do meio ([pendências](docs/02-conformidade-trabalhista.md#pendências-para-uso-oficial)) |
| Lembretes no app, backup agendado, testes do app | 📋 Planejado    | Ver o [quadro do projeto](https://github.com/JaissonTallison/PontoNexo/issues) e o [roteiro](docs/09-roteiro.md) |

O histórico de versões está no [CHANGELOG](CHANGELOG.md).

## Funcionalidades

<details open>
<summary><b>Aplicativo do funcionário</b></summary>

- **Ponto:** uma frase diz o que fazer agora ("Chegou? Toque em 1 · Entrada") e quatro blocos numerados fazem. A hora vem do servidor.
- **Localização no toque:** o GPS é lido só no momento de marcar, nunca em segundo plano. O app acompanha as leituras por até 15 s para ficar com a mais precisa e recusa localização falsa.
- **Regra do empregador:** fora da área, o app pede o motivo (regra padrão) ou recusa e orienta a pedir ajuste ("só dentro da área").
- **Sem internet:** a marcação fica guardada no celular e sai sozinha quando a conexão volta, com a hora do toque.
- **Registros:** o mês em tabela por semana (dia, entrada, saída, horas e total), com detalhe do dia e comprovantes.
- **Pedidos:** esqueci de marcar, marquei errado, marquei sem querer, faltei; acompanha a decisão e registra ciência do mês fechado.
- **Documentos:** espelho de ponto e comprovantes em PDF para compartilhar ou imprimir.

</details>

<details open>
<summary><b>Painel do empregador</b></summary>

- **Hoje:** quem está trabalhando, em pausa ou ainda não marcou; "Para fazer agora" com o botão que resolve cada pendência; últimas marcações com local, distância e motivo.
- **Funcionários:** cadastro em 5 etapas (dados, contrato, horário, local, acesso) com convite por e-mail.
- **Para decidir:** pedidos de ajuste e ocorrências (fora da área, sem internet, relógio divergente).
- **Documentos:** espelho de ponto (Portaria 671, art. 84), relatório de marcações, comprovantes em PDF e acordos escritos, por mês ou período.
- **Configurações:** regra de onde marcar, locais com área no mapa (raio de 2 a 5000 m), horários com vigência e "Alterar escala", feriados, dados da casa, privacidade (LGPD) e conta.
- **Avisos:** sino com os itens que esperam o empregador e resumo diário por e-mail.

</details>

## Arquitetura

```mermaid
flowchart LR
  subgraph Clientes
    APP[App do funcionário<br/>Expo SDK 58 · Android]
    WEB[Painel do empregador<br/>Next.js 16]
  end

  subgraph API[API · NestJS 12]
    AUTH[auth]
    REG[registrador<br/>marcações · NSR · comprovante]
    TRAT[tratamento<br/>ajustes · espelho · fechamento]
    CAD[cadastros<br/>empregador · funcionários · escalas · locais]
    DOC[documentos]
    GOV[governança<br/>auditoria · retenção · LGPD]
    TIME[time<br/>monitor SNTP]
  end

  SHARED[[packages/shared<br/>contratos Zod + regras de domínio]]
  PG[(PostgreSQL 17<br/>RLS · gatilhos de imutabilidade)]
  NTP[(NTP.br)]
  MAIL[Brevo<br/>e-mail transacional]

  APP -- "Bearer token · HTTPS" --> API
  WEB -- "/api/* (mesma origem) · cookie HttpOnly + CSRF" --> API
  APP -.-> SHARED
  WEB -.-> SHARED
  API -.-> SHARED
  API --> PG
  TIME --> NTP
  GOV --> MAIL
```

**Caminho de uma marcação:**

```mermaid
sequenceDiagram
  autonumber
  participant F as Funcionário (app)
  participant A as API (registrador)
  participant B as PostgreSQL
  F->>A: GET /me/punch-context (estado da jornada, regra, locais)
  F->>F: lê o GPS no toque e avalia a área
  F->>A: POST /me/punches (tipo, local, posição, hora do aparelho, client_request_id)
  A->>B: transação com bloqueio por empregador
  A->>A: sequência, duplicidade, área, regra do empregador, relógios
  A->>B: grava marcação (NSR, hash encadeado), alertas e comprovante Ed25519
  A-->>F: comprovante e próximo passo permitido
```

Decisões estruturais estão registradas em [ADRs](docs/adr/README.md). O desenho completo, o modelo de dados e os riscos estão no [plano técnico](docs/01-plano-tecnico.md).

## Módulos da API

| Módulo                                                   | Responsabilidade                                                                                          |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| [`auth`](apps/api/src/modules/auth)                      | Cadastro, login (cookie no painel, token no app), sessões, recuperação e troca de senha, bloqueio por tentativas |
| [`empregador`](apps/api/src/modules/empregador)          | Dados da casa e regra de onde marcar (`requirePresence`)                                                  |
| [`funcionarios`](apps/api/src/modules/funcionarios)      | Funcionários, funções, contratos (regime, carga semanal, acordos), convites                               |
| [`escalas`](apps/api/src/modules/escalas)                | Horários com vigência, alteração com nova versão, feriados                                                |
| [`locais`](apps/api/src/modules/locais)                  | Locais de trabalho, áreas (centro e raio com vigência), autorização por funcionário                       |
| [`registrador`](apps/api/src/modules/registrador)        | Única parte que grava marcações: sequência, NSR, área, comprovante, ocorrências, jornada aberta           |
| [`tratamento`](apps/api/src/modules/tratamento)          | Pedidos de ajuste e tratamentos, espelho de ponto, fechamento e reabertura do mês                         |
| [`documentos`](apps/api/src/modules/documentos)          | Espelho em HTML A4, relatório de marcações, comprovantes em PDF, acordos escritos                         |
| [`governanca`](apps/api/src/modules/governanca)          | Auditoria, incidentes, retenção, pedidos LGPD, exportações, webhooks, resumo diário                       |
| [`notificacoes`](apps/api/src/modules/notificacoes)      | Avisos ao empregador e lembretes de marcação                                                              |
| [`time`](apps/api/src/modules/time)                      | Hora oficial e monitor SNTP de defasagem do relógio                                                        |
| [`health`](apps/api/src/modules/health)                  | `GET /health` e `/health/ready` (banco e relógio)                                                         |

As regras de domínio puras (jornada, sequência, área, EC 141, feriados) ficam em [`packages/shared/src/dominio`](packages/shared/src/dominio), com testes unitários, e são usadas pela API, pelo painel e pelo app.

## Stack tecnológica

| Camada         | Tecnologia                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------ |
| Linguagem      | TypeScript 6 (estrito, sem `any` nem `@ts-ignore`)                                         |
| API            | Node.js 24, NestJS 12, Zod 4 (validação e OpenAPI), argon2id                               |
| Banco          | PostgreSQL 17, Drizzle ORM 0.45, postgres.js; RLS, gatilhos e dois papéis de acesso        |
| Painel web     | Next.js 16, React 19, Tailwind CSS 4, Leaflet + OpenStreetMap                              |
| Aplicativo     | Expo SDK 58, React Native 0.88, Expo Router, expo-location, expo-secure-store, expo-print |
| Compartilhado  | `@pontonexo/shared`: contratos Zod e regras de domínio                                     |
| Testes         | Vitest (unitários e integração com banco real), Playwright (ponta a ponta)                 |
| Monorepo       | pnpm 11 workspaces                                                                         |
| Produção       | Railway (API, painel e PostgreSQL), Brevo (e-mail), EAS Build (APK)                        |

## Começando

### Pré-requisitos

- Node.js 24 (`.nvmrc`) e pnpm 11
- Docker com Compose
- Para o app: celular Android com Expo Go (SDK 58) na mesma rede

### Instalação

```bash
pnpm install
pnpm chaves:gerar      # cria o .env a partir do .env.example e gera as chaves (o .env nunca é versionado)
pnpm infra:up          # PostgreSQL 17 e Mailpit
pnpm build:shared
pnpm db:migrate
pnpm db:seed           # dados fictícios para desenvolvimento
pnpm dev               # API em :5570 (/api/docs) e painel em :5571
pnpm dev:mobile        # em outro terminal: QR code para abrir o app no Expo Go
```

O seed cria uma empregadora (`titular@pontonexo.local`) e dois funcionários (`maria@` e `jose@pontonexo.local`), todos fictícios e só para o ambiente local. A senha de teste está em [docs/05-operacao.md](docs/05-operacao.md).

### Portas locais

| Porta     | Uso                                   |
| --------- | ------------------------------------- |
| 5570      | API (`/api`, documentação em `/api/docs`) |
| 5571      | Painel web                            |
| 5572      | PostgreSQL                            |
| 5575/5576 | Mailpit (SMTP / caixa de entrada)     |
| 8081      | Metro (Expo)                          |

## Qualidade e testes

| Comando                          | O que faz                                                                                     |
| -------------------------------- | --------------------------------------------------------------------------------------------- |
| `pnpm verificar:codigo`          | Barra padrões proibidos: `any`, `@ts-ignore`, degradê, cantos e sombras fora do guia, emoji    |
| `pnpm typecheck`                 | TypeScript estrito em todos os pacotes                                                         |
| `pnpm test`                      | 27 testes unitários de domínio (`shared`) e 72 testes de integração da API com banco real      |
| `pnpm test:e2e`                  | Fluxos de ponta a ponta no painel com Playwright                                               |
| `scripts/testar-restauracao.sh`  | Backup cifrado → restauração em banco novo → compara contagens e a cadeia de hash               |

Rode as verificações uma de cada vez (`pnpm verificar` encadeia as três primeiras).

A **CI no GitHub Actions** ([`ci.yml`](.github/workflows/ci.yml)) roda em todo pull request e em todo push na `main`, em dois jobs paralelos: verificador de código, typecheck, lint do app e build da API e do painel; e os testes de domínio e de integração da API num PostgreSQL 17 real, com chaves geradas na hora. Os testes de integração usam um banco real recriado a cada execução, sem simular o que dá para testar de verdade: RLS, gatilhos de imutabilidade, sequência, área do local, tratamentos, fechamento e documentos.

## Estrutura do repositório

```text
apps/
  api/                 API NestJS (módulos em src/modules, migrações em drizzle/, testes em test/)
  web/                 painel do empregador (Next.js; e2e/ com Playwright)
  mobile/              aplicativo do funcionário (Expo Router em src/app)
packages/
  shared/              contratos Zod e regras de domínio usados pelos três apps
infra/postgres/init/   criação dos papéis do banco local
scripts/               chaves, backup, restauração, verificador de código, marca
docs/                  plano técnico, conformidade, LGPD, API, operação, interface, ADRs
brand/                 identidade visual (SVG oficiais, PNG, favicon)
```

## Produção

| Componente      | Onde                                                                                  |
| --------------- | ------------------------------------------------------------------------------------- |
| Painel web      | https://pontonexo.j4gtecnologia.com.br                                                |
| API             | https://api.pontonexo.j4gtecnologia.com.br/api                                        |
| Banco           | PostgreSQL gerenciado no Railway, sem acesso público                                  |
| E-mail          | API do Brevo, domínio autenticado com SPF, DKIM e DMARC                               |
| Aplicativo      | APK gerado no EAS Build e distribuído por link                                        |

A publicação é automática a partir da branch `main`. Variáveis, papéis do banco, backup e monitoramento estão em [docs/08-implantacao.md](docs/08-implantacao.md).

## Documentação

| Documento                                                        | Conteúdo                                                               |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [Mapa da documentação](docs/README.md)                           | Por onde começar, por perfil de leitor                                 |
| [Plano técnico](docs/01-plano-tecnico.md)                        | Arquitetura, decisões de domínio, modelo de dados, papéis, riscos      |
| [Conformidade trabalhista](docs/02-conformidade-trabalhista.md)  | LC 150, EC 141/2026, Portaria 671, REP-P e pendências para uso oficial |
| [LGPD](docs/03-lgpd.md)                                          | Dados tratados, finalidade, guarda e direitos do titular              |
| [API](docs/04-api.md)                                            | Autenticação, erros e rotas (OpenAPI em [`docs/openapi.json`](docs/openapi.json)) |
| [Operação](docs/05-operacao.md)                                  | Instalação, variáveis, e-mail, banco e verificação                    |
| [Interface](docs/06-interface.md)                                | Guia visual do painel e do app                                         |
| [App no celular e APK](docs/07-teste-em-celular.md)              | Roteiro de teste e geração do APK                                      |
| [Implantação](docs/08-implantacao.md)                            | Produção: Railway, domínios, e-mail, app e rotina de publicação        |
| [Roteiro](docs/09-roteiro.md)                                    | O que vem a seguir e o que depende de decisão                          |
| [ADRs](docs/adr/README.md)                                       | Registro das decisões de arquitetura                                   |
| [Marca](brand/README.md)                                         | Identidade visual e versões da logo                                    |

## Contribuição, segurança e licença

- **Contribuição:** veja [CONTRIBUTING.md](CONTRIBUTING.md). Os commits seguem Conventional Commits em português, e todo PR usa o modelo do repositório.
- **Segurança:** vulnerabilidades são reportadas em canal privado, conforme o [SECURITY.md](SECURITY.md). Não abra issue pública.
- **Licença:** software proprietário. Todos os direitos reservados. O uso, a cópia e a distribuição dependem de autorização expressa do titular.
