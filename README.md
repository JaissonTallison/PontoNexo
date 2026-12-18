# PontoNexo

Controle de jornada para trabalho doméstico: **aplicativo Android** para o funcionário marcar o ponto (React Native com Expo, `apps/mobile`) e **painel web** responsivo para o empregador (`apps/web`). NestJS 12 + Next.js 16 + Expo SDK 58 + PostgreSQL 17.

Só dois perfis: **empregador** (administra pelo painel) e **funcionário** (usa o app). Jornada conforme a EC 141/2026 (fim da escala 6x1: 42 h por semana e 2 folgas desde 16/12/2026; 40 h a partir de 16/12/2027).

> **Registro eletrônico (LC 150/2015, art. 12) sem certificação REP-P.** Não declarado apto ao uso oficial antes de validação jurídica — ver [docs/02-conformidade-trabalhista.md](docs/02-conformidade-trabalhista.md).

- [Plano técnico e arquitetura](docs/01-plano-tecnico.md)
- [Conformidade trabalhista](docs/02-conformidade-trabalhista.md) · [LGPD](docs/03-lgpd.md)
- [API](docs/04-api.md) · [Instalação e operação](docs/05-operacao.md) · [Interface](docs/06-interface.md) · [App, teste no celular e APK](docs/07-teste-em-celular.md) · [Marca](brand/README.md)

```bash
pnpm install && pnpm chaves:gerar && pnpm infra:up && pnpm build:shared && pnpm db:migrate && pnpm db:seed && pnpm dev
pnpm dev:mobile   # em outro terminal: QR code para abrir o app no Expo Go
```
