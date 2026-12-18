# App do funcionário: teste no celular e APK

O funcionário marca o ponto pelo aplicativo **PontoNexo** (React Native com Expo SDK 58, pasta `apps/mobile`). A web ficou só com o painel do empregador (17/12/2026).

## 1. Testar no celular com o Expo Go

Precisa: celular Android com o **Expo Go** atualizado (Play Store, SDK 58) e na **mesma rede Wi-Fi** do computador. O Expo Go só abre projetos do mesmo SDK: se ele for atualizado para um SDK mais novo, o projeto precisa subir junto (`npx expo install expo@^<versão> && npx expo install --fix`).

```bash
# no computador: API e web rodando (pnpm dev) e, em outro terminal:
pnpm dev:mobile
```

Aparece um QR code. No celular, abra o Expo Go › "Scan QR code" e aponte para ele.

- O app descobre sozinho o endereço da API: usa o mesmo IP do computador que serve o Expo, na porta 5570. Não precisa configurar nada.
- Se o celular não abrir o app, confira se o computador e o celular estão na mesma rede e se o firewall libera as portas 8081 (Expo) e 5570 (API).
- Rede que isola os aparelhos (Wi-Fi de visitante): use `pnpm --filter @pontonexo/mobile start --tunnel` e defina `EXPO_PUBLIC_API_URL` com um endereço público da API (por exemplo, um túnel `cloudflared tunnel --url http://localhost:5570`, acrescentando `/api`).
- No Expo Go a tela de abertura e o ícone são os do próprio Expo Go; os do PontoNexo só aparecem no APK.

## 2. Roteiro

**Antes, ajuste a área da casa para onde você está.** O seed põe a Residência num endereço fictício de São Paulo. A regra padrão é "também fora, com justificativa", então a Maria marca, mas o app pede o motivo. Para testar a restrição, ligue "Só dentro da área" em Casa e locais. No celular, abra o painel no navegador (`http://<IP do computador>:5571`, entre como `titular@pontonexo.local`), vá em **Casa e locais › Residência › Ajustar área**, toque em "Usar a posição deste aparelho", defina o raio (ex.: 10 m) e salve.

| # | Passo | Esperado |
|---|---|---|
| 1 | Entrar com `maria@pontonexo.local` / `PontoNexo2026` | Aviso de privacidade (primeira vez); depois a tela Ponto |
| 2 | Entrar com `titular@pontonexo.local` | Recusa: "Este aplicativo é do funcionário. O empregador usa o painel no navegador." |
| 3 | Tocar no bloco colorido "Toque aqui" | Pede a localização (só agora) e mostra "Conferindo sua localização" com a precisão do GPS |
| 4 | Permitir e confirmar | "Residência · você está a X m", depois "Entrada registrada às…", vibração e "Ver comprovante" |
| 5 | Afastar-se além do raio e tentar marcar (regra padrão) | Pede o motivo em botões prontos; marca com observação e o painel mostra a ocorrência |
| 5b | Painel › Casa e locais › "Só dentro da área" | Aviso de risco jurídico pedindo confirmação; depois, marcar fora dá "Você está fora da área" com distância, raio, "Tentar de novo" e "Pedir ajuste" |
| 5c | Negar a localização | "Localização bloqueada" com o botão "Abrir configurações" |
| 6 | Modo avião › marcar › esperar 2 min › tirar do modo avião | "esperando internet" › some sozinho; em "Registros de hoje" fica a **hora do toque** com "enviado depois"; o comprovante mostra também "Recebida pelo servidor em" |
| 7 | Pedidos › Pedir ajuste › Esqueci de marcar | Passo a passo com calendário e relógio do celular; pedido aparece "Em análise" |
| 8 | Painel (web) › Para revisar › aprovar o pedido | No app, Pedidos mostra "Aprovada" e o sino zera ao abrir |
| 9 | Registros › trocar o mês › abrir um dia | Horários, comprovantes e "Pedir ajuste deste dia" quando falta marcação |
| 9b | Registros › Guardar ou enviar (PDF) › Esta semana › Enviar PDF | Abre a lista do Android; WhatsApp/e-mail recebem `espelho-ponto-maria-….pdf` com identificação, horários, totais e assinaturas |
| 9b2 | Abrir um comprovante › Enviar comprovante (PDF) | Chega `comprovante-ponto-<NSR>.pdf` com o comprovante assinado; "Enviar só o código" manda o texto curto |
| 9c | Mesmo caminho › Imprimir | Abre a impressão do Android (impressora ou "Salvar como PDF") |
| 10 | Perfil › Como usar o app › Ouvir | O celular lê o texto em voz alta |
| 11 | Perfil › Sair do app | Volta para o login; o token é apagado do celular |

Anote modelo do aparelho, versão do Android, o que falhou e um print. Problemas de GPS: anote a precisão mostrada. Dentro de casa o GPS costuma ter margem de 5 a 20 m; o sistema desconta essa margem, então raio de 2 ou 3 m funciona para quem está no local.

## 3. Gerar o APK de produção (EAS Build)

O APK é compilado nos servidores da Expo (EAS Build). Não precisa de Android Studio na máquina.

1. Crie uma conta gratuita em expo.dev e entre no terminal: `npx eas-cli@latest login`.
2. Na primeira vez, ligue o projeto à conta: `cd apps/mobile && npx eas-cli@latest init`. Isso grava o `projectId` no `app.json`.
3. Preencha em `apps/mobile/eas.json`, perfil `production`:
   - `EXPO_PUBLIC_API_URL`: endereço público da API **com HTTPS**, terminando em `/api` (ex.: `https://api.seudominio.com.br/api`).
   - `EXPO_PUBLIC_WEB_URL`: endereço do painel (usado no "Esqueci a senha").
   Sem o `EXPO_PUBLIC_API_URL`, o APK avisa "Endereço do servidor não configurado" em vez de tentar o próprio celular.
4. Gere: `npx eas-cli@latest build --platform android --profile production`.
   - Na primeira vez o EAS oferece criar a **chave de assinatura** do app. Aceite: ela fica guardada na conta Expo. **Não perca o acesso a essa conta**: sem a mesma chave não é possível publicar atualizações do app.
   - Ao terminar, o EAS mostra o link para baixar o `.apk`. O perfil `production` sobe o `versionCode` sozinho a cada build.
5. Distribua o link do APK aos funcionários. No painel web, a tela `/app` (onde cai o funcionário que entra pelo navegador) mostra o botão "Baixar o aplicativo" quando `NEXT_PUBLIC_APK_URL` estiver definido no ambiente da web.

O perfil `preview` gera um APK de teste (distribuição interna) com as mesmas regras.

## 4. O que ainda não tem no app

- **Lembretes por notificação.** Os lembretes da web usavam Web Push, que não existe no app. O Expo Go no Android não recebe notificações enviadas pelo servidor; no APK é possível com `expo-notifications` e FCM. Fica para a próxima versão.
- **PDF do comprovante de uma marcação.** O app mostra o comprovante completo e compartilha o código de verificação; o espelho de ponto (dia, semana ou mês) já sai em PDF pelo app.
