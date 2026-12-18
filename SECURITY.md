# Política de segurança

## Como reportar uma vulnerabilidade

**Não abra issue nem pull request com detalhes da vulnerabilidade.** Use o reporte privado do GitHub (aba **Security** › **Report a vulnerability**) ou fale diretamente com o responsável pelo repositório ([@JaissonTallison](https://github.com/JaissonTallison)) por canal privado. Informe:

1. a descrição do problema e o componente afetado (API, painel, aplicativo, banco);
2. como reproduzir;
3. o impacto (por exemplo, acesso aos dados de outro empregador, alteração de marcação, vazamento de dado pessoal);
4. a sugestão de correção, se houver.

A correção é tratada num aviso de segurança privado do repositório até a publicação da versão corrigida.

| Etapa                            | Prazo                                     |
| -------------------------------- | ----------------------------------------- |
| Confirmação do recebimento       | até 2 dias úteis                          |
| Avaliação inicial e gravidade    | até 5 dias úteis                          |
| Correção de gravidade crítica    | prioridade imediata, com aviso ao relator |

## Versões cobertas

Só a versão em produção (a `main`) e o APK mais recente do aplicativo recebem correções de segurança.

## Escopo

Todo o código deste repositório: API, painel, aplicativo, pacote compartilhado, migrações e scripts de operação. Serviços de terceiros (Railway, Brevo, Expo, OpenStreetMap) seguem as políticas dos próprios fornecedores.

## Como o projeto se protege

| Tema                    | Proteção                                                                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Isolamento              | Row-Level Security em toda tabela com `employer_id`; papel da aplicação sem `UPDATE`/`DELETE` nos registros ([ADR-003](docs/adr/ADR-003-isolamento-por-rls.md)) |
| Integridade             | Gatilhos de imutabilidade, cadeia de hash SHA-256 por empregador e comprovante assinado com Ed25519 ([ADR-014](docs/adr/ADR-014-integridade-hash-e-assinatura.md)) |
| Autenticação            | Senha com argon2id, bloqueio após tentativas erradas, limite de requisições por usuário e por IP                                          |
| Sessão no painel        | Cookie `HttpOnly`, `Secure` e `SameSite=Strict`, com proteção anti-CSRF (*double submit*) em toda escrita                                 |
| Sessão no app           | Token no armazenamento seguro do celular, revogado ao sair ([ADR-008](docs/adr/ADR-008-login-do-app-por-token.md))                        |
| Segredos                | Nunca no repositório; `.env` fora do controle de versão; chaves geradas por `pnpm chaves:gerar` e guardadas no provedor                   |
| Dados guardados         | Segredos de integração cifrados com AES-256-GCM; backup lógico cifrado                                                                    |
| Dados pessoais          | Minimização (sem salário, foto ou biometria); logs sem CPF, coordenadas, senhas ou tokens, com teste automatizado ([LGPD](docs/03-lgpd.md)) |
| Navegador               | Cabeçalhos de segurança e política de conteúdo (CSP); documentos gerados sem scripts                                                       |
| Produção                | HTTPS obrigatório, banco sem acesso público, documentação interativa da API desligada                                                      |

## Testes de intrusão

Testes de intrusão só contra ambientes do próprio projeto e com autorização por escrito do responsável. Nunca contra a produção sem aviso prévio. Os relatórios não são versionados.
