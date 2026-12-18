# ADR-012 — Registrador isolado e sem certificação REP-P

- **Situação:** Aceita
- **Data:** 19/10/2026

## Contexto

Não está claro se a Portaria MTP 671/2021 obriga o empregador doméstico. Se obrigar, o registro precisa ser feito por um REP-P certificado (INPI, atestado técnico, AFD/AEJ com CAdES, comprovante PAdES).

## Decisão

O módulo **`registrador`** é a única parte que grava marcações e foi desenhado para ser trocado por um REP-P certificado por meio de um adaptador. O restante (cadastros, tratamento, espelho, fechamento) cumpre o papel de programa de tratamento. O sistema se declara **registro eletrônico do art. 12 da LC 150, sem certificação REP-P**, e não gera AFD nem AEJ.

## Alternativas consideradas

| Alternativa | Por que não |
| ----------- | ----------- |
| Certificar o PontoNexo como REP-P | Custo e prazo altos antes do parecer jurídico. |
| Simular um REP-P | Seria enganoso: nada está simulado como se existisse. |

## Consequências

- O aviso aparece no painel, nos documentos e no README.
- A integração com REP-P depende do parecer jurídico (ver o roteiro).
