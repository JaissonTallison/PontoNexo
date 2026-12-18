# ADR-007 — Aplicativo nativo (Expo) para o funcionário

- **Situação:** Aceita
- **Data:** 17/12/2026

## Contexto

O funcionário marcava pela web (`/app`). No navegador, a localização, o armazenamento sem internet, a vibração e o compartilhamento de PDF são limitados e variam de aparelho para aparelho.

## Decisão

O funcionário usa o aplicativo **PontoNexo** (`apps/mobile`, Expo SDK 58 e Expo Router), distribuído por APK gerado no EAS Build. A web ficou só com o painel do empregador; quem entra no navegador como funcionário vê como instalar o app.

## Alternativas consideradas

| Alternativa | Por que não |
| ----------- | ----------- |
| Continuar com PWA | GPS, fila sem internet e compartilhamento menos confiáveis; experiência diferente em cada navegador. |
| App nativo em Kotlin | Duas bases de código e nenhum reaproveitamento do `shared`. |

## Consequências

- As regras e os contratos continuam no `shared`.
- Os lembretes por Web Push não chegam ao app; precisam de `expo-notifications` (ver o roteiro).
- Cada versão nova do app exige APK novo com `versionCode` maior.
