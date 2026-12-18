# Guia de interface

Segue a skill `visual-profissional`. Decisões (19/10/2026):
- Tokens em `apps/web/src/app/globals.css`; classes comuns em `components/ui.tsx` (`cls`).
- Marca: `--color-marca #000F4B` (azul da logo), `--color-marcador #FE9A02` (laranja da logo). Ação em verde `#0F766E`.
- Fonte IBM Plex Sans/Mono. Cantos 8 px. Sem degradê na interface (só na logo colorida), sem pontos de status, status em texto colorido.
- App do funcionário: celular primeiro, botões de 64 px, barra inferior, confirmação com a avaliação da localização.
- Painel: menu marinho com a logo horizontal (fundo escuro), tabelas zebradas que viram cartões no celular.
- Distinção de status: tentativa pendente no aparelho (não registrada) · registrada · registrada com ocorrência · correção pendente · desconsiderada por correção.
- `scripts/verificar-codigo.mjs` barra degradê, `rounded-xl+`, `shadow-lg+`, emoji, `any`, `@ts-ignore`.
- Marca e versões da logo: `brand/README.md`.

## Painel do empregador (19/10/2026)
Público majoritariamente idoso: linguagem do dia a dia, poucas decisões por tela, nada escondido atrás de termos técnicos.
- **Menu em grupos:** Dia a dia (Início, Funcionários, Marcações, Para revisar) · Fim do mês (Folha do mês, Espelho por funcionário) · Configurar (Casa e locais, Horários e feriados, Dados da casa, Privacidade). Atualizado em 17/12/2026, ver o fim deste guia. Itens com pendência mostram o número em laranja.
- **Para revisar** (`/painel/revisar`) junta pedidos de ajuste e ocorrências em abas; os endereços antigos `/painel/correcoes` e `/painel/ocorrencias` redirecionam.
- **Letra maior:** botão na barra superior; aumenta toda a escala (`html.letra-maior` em `globals.css`) e fica guardado no aparelho.
- **Início:** "Primeiros passos" (some quando tudo está pronto), aviso de mês sem fechamento, indicadores, "Hoje, por funcionário" (cartões no celular).
- **Novo funcionário:** assistente em 5 etapas (dados, contrato, horário, local, acesso); salva na 1ª etapa e permite pular as outras.
- **Folha do mês:** todos os funcionários numa tabela, "Fechar o mês de todos" (pula quem tem pedido pendente e diz o motivo) e exportação para o contador.
- **Casa e locais:** no topo, a regra "Onde o funcionário pode marcar o ponto" ("também fora, com justificativa" é o padrão e vem primeiro; "só dentro da área" pede confirmação com aviso de risco jurídico). Abaixo, os locais: mapa (Leaflet + OpenStreetMap) com busca de endereço; toque ou arraste o marcador e defina o raio em metros (2 a 5000).
- **Confirmações** usam `useConfirm()` (`components/ui.tsx`), nunca `window.confirm`. CPF e celular com máscara (`lib/mascara.ts`).
- **Cabeçalho das telas (19/10/2026):** título + uma frase curta dizendo para que serve a tela, sem ícone (testado e removido: não combinou); frases centralizadas em `components/secoes.ts`. Toda tela tem "← Início" (ou a tela anterior) e as listas longas são paginadas (`usePaged` / `DataTable pageSize`).

## Ajuda, responsividade e botões (20/10/2026)
- As boas-vindas e as dicas automáticas de primeiro uso foram **retiradas** a pedido do cliente (não ficaram boas). Ficaram só as páginas de ajuda, abertas quando a pessoa procura: "Ajuda e explicações" no painel (textos em `components/secoes.ts`) e "Como usar o app" no funcionário, com o botão "Ouvir" (`components/ouvir.tsx`, voz do próprio aparelho).
- **Responsividade:** tabelas viram cartões pela largura do próprio card (`@container`), não da tela. Auditoria de todas as telas do painel em 360, 390, 768, 820, 1024, 1280, 1366, 1920 e 2560 px: sem rolagem lateral nem tabela cortada.
- Botões de ação com ícone (lucide, 18 px) à esquerda do texto; "Salvar e continuar" com a seta à direita.

## Celular: tela fixa e aparelhos (20/10/2026)
- A página nunca rola nem "estica" (`html, body { position: fixed; overflow: hidden }` só em tela; impressão normal). Cada área tem a altura da tela (`h-dvh`) e rola só no conteúdo (`overscroll-none`); topo e barra de baixo ficam parados.
- Só tema claro (`color-scheme: light` + `viewport.colorScheme`): impede o modo escuro forçado do Samsung Internet e do navegador da Xiaomi.
- Campos com 16 px no celular (evita zoom automático do iPhone) e data/hora sem largura mínima do Safari.
- Auditoria em 7 tamanhos Android (320×640 a 412×915: Moto E, Galaxy A03/A14/S23, Moto G, Redmi Note, Xiaomi 13): login cabe sem rolar e nenhuma tela passa da largura.
- **Pedidos do funcionário (20/10/2026):** "Esqueci" (barra de baixo) é o atalho para ajuste no ponto; "Pedidos" acompanha tudo e o botão "Novo pedido" (`/app/correcoes/novo`) reúne todos os tipos: os 4 ajustes de ponto (`components/casos-pedido.ts`, inclusive "Marquei sem querer" = desconsiderar marcação) e o pedido sobre os próprios dados (LGPD). `/app/corrigir?caso=<id>` abre o passo a passo já no caso escolhido. O "Hoje" mostra as marcações em grade de 2 colunas (sem rolagem lateral).

## Aplicativo do funcionário e painel enxuto (17/12/2026)
- **App nativo** (`apps/mobile`, Expo SDK 58): os mesmos tokens da web em `src/lib/tema.ts` (marca `#000F4B`, marcador `#FE9A02`, ação `#0F766E`, cores dos 4 blocos), fonte IBM Plex Sans, cantos de 8 px, sem degradê, status em texto colorido. Ícones `lucide-react-native`.
- **4 abas** na barra azul-marinho: **Ponto** (relógio pela hora do servidor, blocos 1–4, confirmação com a avaliação do local e motivos prontos, fila sem internet, "Hoje"), **Registros** (mês com totais e um cartão por dia), **Pedidos** (lista, "Novo pedido" com os 4 casos e ciência dos meses fechados) e **Perfil** (trocar senha, privacidade, como usar com "Ouvir", sair). O antigo "Esqueci" virou o "Novo pedido", que traz "Esqueci de marcar" como primeira opção.
- Data e hora do pedido usam o calendário e o relógio do próprio celular. Motivo livre: o microfone do teclado substitui o antigo "Falar o motivo".
- **Web:** só o painel do empregador. Quem entra com acesso de funcionário cai em `/app`, que explica como instalar o aplicativo.
- **Menu do painel:** Dia a dia (Início, Funcionários, Marcações, Para revisar) · Fim do mês (Folha do mês, Espelho por funcionário) · Configurar (Casa e locais, Horários e feriados, Dados da casa, Privacidade). Saíram "Mais opções" (Auditoria, Incidentes), "Usuários" e "Integrações".


## App do funcionário: layout enxuto (17/12/2026)

- **Princípio:** uma frase diz o que fazer agora e um bloco grande faz. O resto aparece só quando há algo a resolver.
- **Cabeçalho:** "Olá, nome", data e hora certa (do servidor), sino de pendências.
- **Ponto:** frase-guia ("Chegou? Toque em 1 · Entrada"), os 4 blocos numerados (o da vez colorido com "Toque aqui"; o feito esmaecido com o horário e abre o comprovante; o que ainda não pode, cinza) e o quadro "Registros de hoje", em formato de extrato: tipo, horário com segundos, local e distância, NSR e o total trabalhado no dia; cada linha abre o comprovante. Confirmação, "Conferindo sua localização", bloqueio e "Pronto!" sobem de baixo, como folhas.
- **Registros:** total do mês num bloco azul-marinho e os dias agrupados por semana (título com as datas e o total da semana). Cada dia trabalhado é uma linha: dia da semana e número, entrada → saída, horas com ✓ ou o problema em laranja; folgas e feriados numa linha discreta abaixo. Tocar no dia abre uma folha com as marcações (cada uma leva ao comprovante) e "Pedir ajuste deste dia" quando falta algo.
- **Abertura:** logo empilhado (símbolo e nome) sobre azul-marinho, na tela nativa do APK (`expo-splash-screen`, `assets/splash.png`) e numa tela do próprio app enquanto carrega. No Expo Go, antes dela aparece a tela de carregamento do próprio Expo Go (fundo branco, nome do app e "Downloading…"): é só do ambiente de teste e não existe no APK.
- **Pedidos:** botão grande "Pedir ajuste", depois "Precisa da sua resposta" (só quando há) e "Meus pedidos"; meses fechados ficam atrás de "Ver meses fechados".
- Superfícies planas com borda fina; sombra só leve.
- **Guardar ou enviar (PDF):** em Registros, botão "Guardar ou enviar (PDF)" (Hoje, Esta semana ou o mês na tela) e, no detalhe do dia, "Enviar este dia". "Enviar PDF" abre a lista de compartilhamento do Android (WhatsApp, e-mail, Drive, Telegram, salvar no aparelho); "Imprimir" abre a impressão do sistema.

## Layout do app em qualquer celular (17/12/2026)

- **Edge-to-edge (Android 15+, padrão do Expo):** o app desenha atrás da barra de status e da barra de navegação. Cada borda usa o recuo real do aparelho (`react-native-safe-area-context`): cabeçalho azul com `insets.top`, barra de abas com 56 dp + `insets.bottom` (gestos ≈ 16–24 dp, 3 botões ≈ 48 dp), telas fora das abas com `insets.bottom` no fim da rolagem, e `insets.left/right` nas laterais.
- **`Tela` (components/ui.tsx):** toda tela rolável usa esse componente. Margem lateral de 12 dp (abaixo de 360 dp de largura), 16 dp (celular) ou 24 dp (600 dp ou mais), conteúdo com no máximo 640 dp centralizado (tablet e Z Fold aberto), puxar para atualizar e `KeyboardAvoidingView` com `behavior="padding"` e a altura do cabeçalho, porque no edge-to-edge a janela não encolhe com o teclado.
- **Medidas (`medidasPara` em lib/tema.ts, `useMedidas` em ui.tsx):** `estreita` (< 360 dp: Galaxy A antigos, tela externa do Z Fold) e `baixa` (< 700 dp de altura). Os blocos 1–4 têm 108 dp (tela baixa), 124 dp ou 140 dp (≥ 850 dp); relógio do cabeçalho, logo e textos de destaque diminuem na tela estreita.
- **Fonte do sistema:** o texto acompanha o tamanho de fonte do celular até 1,3× (`MAX_ESCALA_FONTE`); a barra de abas e o número dos blocos não aumentam, para não cortar.
- **Janela de baixo:** altura máxima = tela − barra de status − 24 dp, recuo do teclado e do `insets.bottom`, largura máxima de 640 dp.
