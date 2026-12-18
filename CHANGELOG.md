# Histórico de versões

Todas as mudanças relevantes do PontoNexo. O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), e as versões seguem o [Versionamento Semântico](https://semver.org/lang/pt-BR/). A versão da API e do painel está no `package.json` de cada app; o aplicativo tem versão própria (`apps/mobile/app.json`).

## [Não lançado]

- Integração contínua no GitHub Actions: verificador de código, typecheck, lint do app, build da API e do painel e testes de integração num PostgreSQL 17 real, em todo pull request e push na `main`.
- Documentação completa do repositório: README, mapa da documentação, implantação, roteiro, 15 ADRs, guias de contribuição e de segurança, modelos de issue e de pull request.

## [0.1.0] — 18/12/2026

Primeira versão em produção: API e painel no Railway, com domínio próprio e HTTPS, e aplicativo Android 1.0.0 (versionCode 4).

### Adicionado

- **Aplicativo nativo do funcionário** (Expo SDK 58): ponto com quatro blocos, localização no toque, marcação sem internet pela hora do toque, registros do mês, pedidos de ajuste, comprovantes e espelho de ponto em PDF.
- **Painel por tarefas:** Hoje, Funcionários, Para decidir, Documentos e Configurações, com busca no topo, sino de avisos e rodapé com a versão.
- **Documentos legais:** espelho de ponto com os itens da Portaria 671 (art. 84), relatório de marcações com a verificação da cadeia, comprovantes em PDF e acordos escritos.
- **Regra de onde marcar**, definida pelo empregador ("também fora, com justificativa" ou "só dentro da área"), com raio a partir de 2 m.
- **Alterar escala** com "Vale a partir de": cria uma versão nova e preserva os meses anteriores.
- **EC 141/2026:** limite semanal por data (44 h, 42 h, 40 h) e duas folgas por semana.
- Mapa dos locais com busca tolerante a erro de digitação e "Usar a posição deste aparelho".
- E-mails com o modelo da marca, resistentes ao modo escuro do Gmail.

### Alterado

- A web ficou só com o painel do empregador; o funcionário usa o aplicativo.
- Só dois perfis: empregador e funcionário (gestor e contador desativados, sem apagar o histórico).
- Registros do app em tabela por semana (dia, entrada, saída, horas e total).
- A regra padrão de presença passou a ser "também fora, com justificativa".

### Corrigido

- Aprovar a inclusão de uma entrada esquecida abre a jornada: o app passa a pedir pausa ou saída e mostra a entrada incluída.
- O app busca a regra de presença a cada marcação; trocar a regra no painel vale sem reabrir o app.
- Hoje sem marcação não aparece mais como "Completo" nos registros.
- App aberto sem internet não cai mais no login; a fila sem internet guarda o usuário dono de cada marcação.
- Mensagens claras quando o navegador bloqueia a localização no cadastro de locais.

## [0.0.1] — 19/10/2026 a 20/10/2026

Fundação do sistema, antes da primeira publicação.

### Adicionado

- Monorepo com API (NestJS), painel (Next.js) e regras compartilhadas.
- Banco com RLS por empregador, gatilhos de imutabilidade e papel da aplicação sem `UPDATE`/`DELETE`.
- Registrador com NSR, sequência validada, área do local, ocorrências, cadeia de hash e comprovante assinado (Ed25519).
- Tratamento com a regra das duas partes, espelho de ponto e fechamento do mês com ciência.
- Governança: auditoria, incidentes, monitor de hora (SNTP), retenção, LGPD, exportações, webhooks e backup cifrado.
- Login por e-mail e senha, recuperação de senha e e-mail transacional pelo Brevo.

### Removido

- Entrada por código SMS e por biometria (passkey), com os dados apagados.
- Boas-vindas e dicas automáticas de primeiro uso.

[Não lançado]: https://github.com/JaissonTallison/PontoNexo/compare/v0.1.0...main
[0.1.0]: https://github.com/JaissonTallison/PontoNexo/releases/tag/v0.1.0
