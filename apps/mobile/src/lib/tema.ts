/**
 * Tokens do PontoNexo no aplicativo: os mesmos de apps/web/src/app/globals.css (guia: docs/06-interface.md).
 * Cantos de 8 px, sem degradê, status em texto colorido (sem pontinhos).
 */
export const cor = {
  marca: '#000f4b',
  marca2: '#0b2466',
  marca3: '#1d3a80',
  acao: '#0f766e',
  acaoSuave: '#e6f4f2',
  marcador: '#fe9a02',
  atencao: '#b45309',
  atencaoSuave: '#fdf6ec',
  perigo: '#b42318',
  perigoSuave: '#fdf1f0',
  fundo: '#f4f7fa',
  card: '#ffffff',
  texto: '#0f1c2a',
  texto2: '#334155',
  texto3: '#52606d',
  borda: '#d9e2ec',
  bordaForte: '#bcccdc',
  realce: '#e2e9f3',
  marcaSuave: '#e8edf7',
  blocoEntrada: '#047857',
  blocoPausa: '#1d4ed8',
  blocoRetorno: '#c2410c',
  blocoSaida: '#dc2626',
  branco: '#ffffff',
} as const;

export const fonte = {
  regular: 'IBMPlexSans_400Regular',
  media: 'IBMPlexSans_500Medium',
  semi: 'IBMPlexSans_600SemiBold',
  negrito: 'IBMPlexSans_700Bold',
} as const;

export const tamanho = { xs: 12.5, sm: 14, base: 15, md: 17, lg: 19, xl: 23, xxl: 28 } as const;

export const RAIO = 8;

/** Sombra leve dos cartões (Android usa elevation). */
export const sombraCartao = {
  shadowColor: '#102a43',
  shadowOpacity: 0.05,
  shadowRadius: 4,
  shadowOffset: { width: 0, height: 1 },
  elevation: 1,
} as const;

/**
 * Medidas que se adaptam ao aparelho (de um Galaxy A de 360 dp, ou a tela externa do Z Fold, a um Galaxy Tab).
 * Tudo em dp: o Android já converte pela densidade de cada tela.
 */
export interface Medidas {
  /** Largura útil da janela, em dp. */
  largura: number;
  altura: number;
  /** Tela estreita (abaixo de 360 dp): margens e fontes de destaque menores. */
  estreita: boolean;
  /** Tela baixa (abaixo de 700 dp de altura): blocos mais baixos para caber sem rolar. */
  baixa: boolean;
  /** Margem lateral do conteúdo. */
  margem: number;
  /** Largura máxima do conteúdo (em tablet e celular dobrável aberto o conteúdo não estica de borda a borda). */
  larguraMax: number;
}

export function medidasPara(largura: number, altura: number): Medidas {
  const estreita = largura < 360;
  return { largura, altura, estreita, baixa: altura < 700, margem: estreita ? 12 : largura >= 600 ? 24 : 16, larguraMax: 640 };
}

/** Limite do aumento de fonte do sistema (Samsung vem com fonte grande): legível sem quebrar o layout. */
export const MAX_ESCALA_FONTE = 1.3;
