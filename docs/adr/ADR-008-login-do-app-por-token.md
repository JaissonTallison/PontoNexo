# ADR-008 — Login do aplicativo por token

- **Situação:** Aceita
- **Data:** 17/12/2026

## Contexto

O painel usa cookie `HttpOnly` com proteção anti-CSRF. O aplicativo não é um navegador e precisa guardar a sessão com segurança no celular.

## Decisão

`POST /auth/login` com `client: "app"` devolve um **token** no corpo. O app guarda o token no armazenamento seguro do aparelho (`expo-secure-store`) e envia `Authorization: Bearer`. A sessão renova a cada uso e vence depois de 30 dias sem uso; sair revoga o token no servidor. Nesse caminho não há conferência anti-CSRF, porque o navegador nunca envia esse cabeçalho sozinho.

## Alternativas consideradas

| Alternativa | Por que não |
| ----------- | ----------- |
| Cookie também no app | Gerenciar cookie no React Native é frágil e não traz ganho de segurança. |
| Token longo sem renovação | Sessão perdida em uso contínuo ou token válido por tempo demais. |

## Consequências

- Painel e app compartilham as mesmas rotas e permissões.
- O app recusa o perfil de empregador.
