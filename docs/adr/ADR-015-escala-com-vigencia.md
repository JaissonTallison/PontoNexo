# ADR-015 — Horários com vigência: alterar cria uma versão nova

- **Situação:** Aceita
- **Data:** 18/12/2026

## Contexto

O espelho de meses anteriores precisa continuar mostrando o horário combinado na época. Editar um horário no lugar mudaria o passado.

## Decisão

Horários (`work_schedules`) não são editados no lugar. **Alterar** (`POST /schedules/:id/revise`) cria uma versão nova a partir da data "Vale a partir de":

- as atribuições que começam nessa data ou depois passam para a versão nova;
- as anteriores terminam na véspera e ganham uma atribuição nova a partir da data;
- a versão antiga é arquivada e a alteração entra na auditoria;
- a data não pode cair num mês já fechado.

## Alternativas consideradas

| Alternativa | Por que não |
| ----------- | ----------- |
| Editar no lugar | Reescreve o horário combinado dos meses passados e muda o espelho já fechado. |
| Proibir alteração | Obriga o empregador a recriar o horário e reatribuir cada funcionário. |

## Consequências

- O espelho de qualquer mês usa o horário vigente naquele dia.
- Os testes conferem a versão nova, o arquivamento e a recusa de horário sem dias.
