# ADR-011 — Regra de onde marcar definida pelo empregador

- **Situação:** Aceita
- **Data:** 17/12/2026

## Contexto

Alguns empregadores querem que o ponto só seja marcado em casa. Recusar a marcação, porém, pode deixar horas trabalhadas sem registro, o que é um risco jurídico para o próprio empregador.

## Decisão

O empregador escolhe em Configurações (`employers.require_presence`):

- **Também fora, com justificativa** (padrão desde a migração `0013`): fora da área, o app pede o motivo e a marcação é aceita com ocorrência.
- **Só dentro da área:** fora da área, a API responde `OUTSIDE_AREA` ou `LOCATION_NOT_ALLOWED`; o funcionário pede ajuste em Pedidos. Ativar exige confirmação com aviso de risco jurídico.

A API decide sempre. O app confere antes, para orientar, e busca a regra atual a cada marcação, para valer a troca feita no painel sem reabrir o app.

## Alternativas consideradas

| Alternativa | Por que não |
| ----------- | ----------- |
| Sempre recusar fora da área | Horas sem registro e risco jurídico. |
| Nunca conferir a área | O empregador perde a evidência de onde a marcação foi feita. |

## Consequências

- Nunca há penalidade automática.
- Locais do tipo viagem e locais sem área não são conferidos.
