# ADR-004 — Registros imutáveis, ajustes como tratamentos e regra das duas partes

- **Situação:** Aceita
- **Data:** 19/10/2026

## Contexto

A idoneidade do registro (LC 150, art. 12) depende de ninguém conseguir alterar uma marcação depois de feita, nem o empregador. Mas esquecer de marcar e marcar errado são situações reais, que precisam de correção.

## Decisão

- As marcações originais **nunca mudam**: gatilhos bloqueiam `UPDATE` e `DELETE`, além das permissões do papel da aplicação (ADR-003).
- Toda correção é um **tratamento**: inclusão, desconsideração ou abono de ausência, com valor anterior, valor posterior, motivo, responsável e data.
- **Quem pede não decide:** o pedido do funcionário é decidido pelo empregador; a proposta do empregador é aceita ou contestada pelo funcionário.
- As "marcações efetivas" são derivadas: originais não desconsideradas mais as inclusões. O espelho é sempre calculado, nunca gravado por cima.
- Aprovar uma inclusão atualiza a jornada aberta (`syncOpenSession`), para o app pedir o próximo passo certo.

## Alternativas consideradas

| Alternativa | Por que não |
| ----------- | ----------- |
| Editar a marcação com histórico | A marcação original deixa de ser prova; o histórico vira a única fonte e pode ser contestado. |
| Empregador corrige sozinho | Contraria a Portaria 671 (a empresa não insere marcação) e enfraquece a prova. |

## Consequências

- O registro original sempre existe e é verificável.
- Mês fechado não aceita tratamento até ser reaberto, com motivo e auditoria.
- Os testes conferem a imutabilidade, a regra das duas partes e a jornada depois da aprovação.
