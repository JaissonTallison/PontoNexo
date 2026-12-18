# ADR-005 — Hora oficial do servidor com monitor SNTP

- **Situação:** Aceita
- **Data:** 19/10/2026

## Contexto

O relógio do celular pode estar errado ou ser alterado pelo usuário. A marcação precisa de uma hora confiável e verificável.

## Decisão

- A hora oficial é a do **servidor**, em UTC, no instante do recebimento. A hora do aparelho é guardada como evidência.
- Um monitor **SNTP** mede a defasagem do relógio do servidor contra o NTP.br e grava cada medição. Defasagem acima do limite abre incidente e marca as marcações com `clock_status = drift`.
- Divergência entre o aparelho e o servidor vira ocorrência para o empregador, sem penalidade automática.
- Exceção: marcação sem internet (ADR-010).

## Alternativas consideradas

| Alternativa | Por que não |
| ----------- | ----------- |
| Hora do aparelho | Fácil de manipular e sem como provar. |
| Serviço de carimbo de tempo externo | Custo e dependência sem ganho proporcional para este uso. |

## Consequências

- Em produção, o host precisa de NTP ativo.
- O app mostra a hora do servidor, corrigida pela diferença medida.
