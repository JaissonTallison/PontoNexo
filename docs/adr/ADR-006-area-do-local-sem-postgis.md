# ADR-006 — Área do local como círculo, sem PostGIS

- **Situação:** Aceita
- **Data:** 19/10/2026

## Contexto

O empregador define onde o funcionário pode marcar. Na prática, o local é uma casa: um ponto e um raio resolvem.

## Decisão

A área é um **círculo** (centro e raio, com vigência). A distância é calculada pela fórmula de Haversine em `packages/shared/src/dominio/geo.ts`, com testes, e desconta a margem de erro informada pelo GPS (até 50 m). Raio de 2 a 5000 m; coordenadas em `numeric(9,6)`.

## Alternativas consideradas

| Alternativa | Por que não |
| ----------- | ----------- |
| PostGIS com polígonos | Só se justifica com formas complexas ou consultas espaciais em volume, que este caso não tem. |

## Consequências

- A mesma regra roda no app (antes de enviar) e na API (que decide).
- Polígono, se um dia for preciso, é uma ADR nova.
