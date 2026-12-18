# Mapa da documentação

Por onde começar, conforme quem está lendo. Cada documento traz a data das decisões; os mais antigos são mantidos como registro.

## Por perfil

| Quem                                   | Comece por                                                                                                                                   |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Direção e avaliação do produto         | [README](../README.md) → [Conformidade trabalhista](02-conformidade-trabalhista.md) → [LGPD](03-lgpd.md) → [Roteiro](09-roteiro.md)           |
| Jurídico e contabilidade               | [Conformidade trabalhista](02-conformidade-trabalhista.md) → [LGPD](03-lgpd.md) → seção "Riscos" do [plano técnico](01-plano-tecnico.md#8-riscos) |
| Arquitetura e engenharia               | [Plano técnico](01-plano-tecnico.md) → [ADRs](adr/README.md) → [API](04-api.md) → [CONTRIBUTING](../CONTRIBUTING.md)                         |
| Operação e infraestrutura              | [Operação](05-operacao.md) → [Implantação](08-implantacao.md) → [SECURITY](../SECURITY.md)                                                   |
| Design e produto                       | [Interface](06-interface.md) → [Marca](../brand/README.md)                                                                                   |
| Teste do aplicativo                    | [App no celular e APK](07-teste-em-celular.md)                                                                                               |

## Documentos

| #   | Documento                                                | Conteúdo                                                                                               |
| --- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 01  | [Plano técnico](01-plano-tecnico.md)                     | Arquitetura, decisões de domínio, modelo de dados, papéis, etapas, riscos e auditorias                 |
| 02  | [Conformidade trabalhista](02-conformidade-trabalhista.md) | LC 150/2015, EC 141/2026, Portaria MTP 671/2021, REP-P e o que falta para uso oficial                 |
| 03  | [LGPD](03-lgpd.md)                                       | Dados tratados, finalidade, guarda, segurança e direitos do titular                                    |
| 04  | [API](04-api.md)                                         | Autenticação, formato de erro e rotas; contrato OpenAPI em [openapi.json](openapi.json)               |
| 05  | [Operação](05-operacao.md)                               | Ambiente local, variáveis, e-mail, banco, verificação e backup                                         |
| 06  | [Interface](06-interface.md)                             | Guia visual e decisões de tela do painel e do app                                                      |
| 07  | [App no celular e APK](07-teste-em-celular.md)           | Roteiro de teste no Expo Go e geração do APK no EAS                                                    |
| 08  | [Implantação](08-implantacao.md)                         | Produção no Railway, domínios, e-mail, banco, app e rotina de publicação                               |
| 09  | [Roteiro](09-roteiro.md)                                 | Próximas entregas, dívidas conhecidas e decisões pendentes                                             |
| —   | [ADRs](adr/README.md)                                    | Decisões de arquitetura, uma por arquivo                                                               |

## Regras da documentação

- Mudança que altera como algo funciona atualiza o documento no mesmo PR.
- Decisão estrutural vira ADR em [`adr/`](adr/README.md), a partir do [modelo](adr/_modelo.md).
- Datas no formato DD/MM/AAAA. Nada de segredo, senha real, chave ou dado pessoal real em documento.
- O contrato da API é gerado dos schemas Zod: depois de mudar uma rota, rode `pnpm --filter @pontonexo/api openapi` e versione o `openapi.json`.
