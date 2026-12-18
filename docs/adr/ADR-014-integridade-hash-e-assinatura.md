# ADR-014 — Cadeia de hash e comprovante assinado

- **Situação:** Aceita
- **Data:** 19/10/2026

## Contexto

O empregador, o funcionário e um eventual perito precisam conseguir verificar que nenhum registro foi apagado, alterado ou inserido fora de ordem.

## Decisão

- Cada marcação recebe um **NSR** sequencial por empregador.
- Marcações, tratamentos e eventos de auditoria formam uma **cadeia de hash SHA-256** por empregador; `GET /punches/integrity` confere a cadeia.
- Cada marcação gera um **comprovante assinado com Ed25519** pela chave do servidor, verificável pelo código em `GET /receipts/verify/:code`, sem login.
- O comprovante **não é ICP-Brasil nem PAdES** (ADR-012).

## Alternativas consideradas

| Alternativa | Por que não |
| ----------- | ----------- |
| Só a imutabilidade no banco | Não permite a verificação independente por quem recebe o comprovante. |
| Assinatura ICP-Brasil | Exige certificado e infraestrutura que só fazem sentido com REP-P. |

## Consequências

- Trocar a chave de assinatura exige um `RECEIPT_KEY_ID` novo, para os comprovantes antigos continuarem válidos.
- O relatório de marcações inclui a verificação da cadeia.
