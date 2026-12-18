# ADR-010 — Marcação sem internet pela hora do toque

- **Situação:** Aceita
- **Data:** 17/12/2026

## Contexto

Muitas casas têm sinal fraco. Registrar pela hora em que a internet voltou deslocaria a jornada real; aceitar a hora do celular sem limite abriria espaço para fraude.

## Decisão

- Sem conexão, o app guarda a **tentativa** e mostra que ela ainda não foi registrada. Cada tentativa guarda o usuário dono, para não sair na sessão de outra pessoa num celular compartilhado.
- Ao reconectar, o app envia com `offline: true` e a diferença de relógio medida quando estava online (`deviceClockOffsetMs`).
- O servidor registra pela **hora do toque** corrigida, se ela ficar entre a marcação anterior (+30 s) e o recebimento, até 72 h para trás; senão vale o recebimento.
- A hora do recebimento fica guardada (`received_at`, coberta pelo hash), aparece no comprovante e no espelho (S) e gera ocorrência para o empregador.

## Alternativas consideradas

| Alternativa | Por que não |
| ----------- | ----------- |
| Registrar pelo recebimento | Desloca a jornada real e prejudica o funcionário. |
| Bloquear sem internet | Deixa horas trabalhadas sem registro. |

## Consequências

- Quem chamar a API diretamente com `offline: true` escolhe a hora dentro da janela; reduzir a janela é decisão de negócio em aberto.
- Nada se perde em silêncio: o status pendente é explícito.
