# ADR-009 — Só dois perfis: empregador e funcionário

- **Situação:** Aceita
- **Data:** 17/12/2026

## Contexto

Os perfis de gestor delegado e contador não eram usados, mas complicavam as telas, as permissões e os testes. O público é a família que emprega, muitas vezes pessoas idosas.

## Decisão

O sistema tem só **`employer_owner`** (painel) e **`employee`** (app). A migração `0011` desativa os vínculos antigos sem apagá-los, para a auditoria continuar apontando para quem fez cada ação. O contador recebe o espelho pela exportação do mês.

## Alternativas consideradas

| Alternativa | Por que não |
| ----------- | ----------- |
| Manter os perfis escondidos | Código e permissões sem uso continuam exigindo teste e revisão. |

## Consequências

- Menos telas e menos decisões para o empregador.
- Um perfil novo exige uma ADR nova.
