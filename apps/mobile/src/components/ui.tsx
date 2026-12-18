import { Check } from 'lucide-react-native';
import { HeaderHeightContext } from 'expo-router/react-navigation';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TextInput,
  useWindowDimensions,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cor, fonte, MAX_ESCALA_FONTE, medidasPara, RAIO, sombraCartao, tamanho, type Medidas } from '@/lib/tema';

type Peso = 'regular' | 'media' | 'semi' | 'negrito';

/** Medidas da tela atual; mudam ao girar, dobrar ou desdobrar o aparelho. */
export function useMedidas(): Medidas {
  const { width, height } = useWindowDimensions();
  return useMemo(() => medidasPara(width, height), [width, height]);
}

/** true dentro das abas: a barra de abas já cuida do espaço da barra de navegação do Android. */
export const NaAbaContext = createContext(false);

/** Texto com a fonte da marca. Respeita o tamanho de fonte do celular até o limite em que o layout continua inteiro. */
export function Text({ peso = 'regular', style, ...rest }: TextProps & { peso?: Peso }) {
  return <RNText maxFontSizeMultiplier={MAX_ESCALA_FONTE} {...rest} style={[{ fontFamily: fonte[peso], color: cor.texto, fontSize: tamanho.base }, style]} />;
}

export function Titulo({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <Text peso="negrito" accessibilityRole="header" style={[{ fontSize: tamanho.xl, color: cor.marca }, style]}>
      {children}
    </Text>
  );
}

/**
 * Área rolável de uma tela: fundo, margens que se ajustam à largura do aparelho, conteúdo centralizado
 * em telas largas, espaço para a barra de navegação do Android (fora das abas) e o teclado sem cobrir campos.
 */
export function Tela({ children, onRefresh, refreshing = false, gap = 16 }: { children: ReactNode; onRefresh?: () => void; refreshing?: boolean; gap?: number }) {
  const m = useMedidas();
  const insets = useSafeAreaInsets();
  const naAba = useContext(NaAbaContext);
  const cabecalho = useContext(HeaderHeightContext) ?? 0;
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={cabecalho} style={{ flex: 1, backgroundColor: cor.fundo }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: m.margem,
          paddingBottom: (naAba ? m.margem : 24) + (naAba ? 0 : insets.bottom),
          paddingLeft: m.margem + insets.left,
          paddingRight: m.margem + insets.right,
        }}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[cor.marca]} progressBackgroundColor={cor.card} /> : undefined}
      >
        <View style={{ width: '100%', maxWidth: m.larguraMax, alignSelf: 'center', gap }}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Cartao({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.cartao, style]}>{children}</View>;
}

type Variante = 'primario' | 'marca' | 'secundario' | 'perigo' | 'fantasma';

export function Botao({
  children,
  onPress,
  variante = 'primario',
  ocupado = false,
  desativado = false,
  icone,
  alto = false,
  style,
  rotulo,
}: {
  children: ReactNode;
  onPress: () => void;
  variante?: Variante;
  ocupado?: boolean;
  desativado?: boolean;
  icone?: ReactNode;
  alto?: boolean;
  style?: StyleProp<ViewStyle>;
  rotulo?: string;
}) {
  const off = desativado || ocupado;
  const fundo: Record<Variante, string> = { primario: cor.acao, marca: cor.marca, secundario: cor.card, perigo: cor.perigo, fantasma: 'transparent' };
  const textoCor = variante === 'secundario' || variante === 'fantasma' ? cor.marca : cor.branco;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ disabled: off, busy: ocupado }}
      style={({ pressed }) => [
        s.botao,
        { minHeight: alto ? 56 : 48, backgroundColor: fundo[variante], opacity: off ? 0.5 : pressed ? 0.85 : 1 },
        variante === 'secundario' ? { borderWidth: 1, borderColor: cor.bordaForte } : null,
        style,
      ]}
    >
      {ocupado ? <ActivityIndicator color={textoCor} /> : icone}
      <Text peso="semi" style={{ color: textoCor, fontSize: alto ? tamanho.md : tamanho.base }}>
        {children}
      </Text>
    </Pressable>
  );
}

type Tom = 'ok' | 'warn' | 'error' | 'info';
const TOM: Record<Tom, { fundo: string; borda: string; texto: string }> = {
  ok: { fundo: cor.acaoSuave, borda: cor.acao, texto: cor.acao },
  warn: { fundo: cor.atencaoSuave, borda: cor.marcador, texto: cor.atencao },
  error: { fundo: cor.perigoSuave, borda: cor.perigo, texto: cor.perigo },
  info: { fundo: cor.marcaSuave, borda: cor.borda, texto: cor.marca },
};

export function Aviso({ tom, children }: { tom: Tom; children: ReactNode }) {
  const t = TOM[tom];
  return (
    <View accessibilityRole="alert" style={{ backgroundColor: t.fundo, borderColor: t.borda, borderWidth: 1, borderRadius: RAIO, padding: 12 }}>
      <Text peso="semi" style={{ color: t.texto }}>
        {children}
      </Text>
    </View>
  );
}

export function Carregando() {
  return (
    <View style={{ padding: 32, alignItems: 'center' }}>
      <ActivityIndicator size="large" color={cor.marca} />
    </View>
  );
}

export function Erro({ mensagem, onTentar }: { mensagem: string; onTentar: () => void }) {
  return (
    <View style={{ gap: 12 }}>
      <Aviso tom="error">{mensagem}</Aviso>
      <Botao variante="secundario" onPress={onTentar}>
        Tentar de novo
      </Botao>
    </View>
  );
}

export function Campo({ rotulo, erro, dica, style, ...rest }: TextInputProps & { rotulo: string; erro?: string; dica?: string }) {
  const [foco, setFoco] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text peso="semi" style={{ color: cor.texto2, fontSize: tamanho.sm }}>
        {rotulo}
      </Text>
      <TextInput
        {...rest}
        accessibilityLabel={rotulo}
        maxFontSizeMultiplier={MAX_ESCALA_FONTE}
        placeholderTextColor={cor.texto3}
        onFocus={(e) => {
          setFoco(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFoco(false);
          rest.onBlur?.(e);
        }}
        style={[s.campo, { borderColor: erro ? cor.perigo : foco ? cor.acao : cor.borda }, style]}
      />
      {erro ? <Text style={{ color: cor.perigo, fontSize: tamanho.sm }}>{erro}</Text> : dica ? <Text style={{ color: cor.texto3, fontSize: tamanho.sm }}>{dica}</Text> : null}
    </View>
  );
}

/** Opção grande de escolher (borda verde quando marcada). */
export function Opcao({ selecionada, onPress, children, rotulo }: { selecionada: boolean; onPress: () => void; children: ReactNode; rotulo?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ selected: selecionada }}
      style={({ pressed }) => [s.opcao, { borderColor: selecionada ? cor.acao : cor.borda, backgroundColor: selecionada ? cor.acaoSuave : pressed ? cor.realce : cor.card }]}
    >
      {children}
    </Pressable>
  );
}

/**
 * Motivo em um toque: respostas prontas e "Outro motivo" com texto livre.
 * Para falar em vez de digitar, o microfone do próprio teclado do celular funciona no campo de texto.
 */
export function MotivosRapidos({ titulo, opcoes, valor, onChange }: { titulo: string; opcoes: string[]; valor: string; onChange: (v: string) => void }) {
  const [outro, setOutro] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Text peso="negrito" style={{ fontSize: tamanho.md }}>
        {titulo}
      </Text>
      {opcoes.map((o) => {
        const on = !outro && valor === o;
        return (
          <Opcao
            key={o}
            selecionada={on}
            onPress={() => {
              setOutro(false);
              onChange(o);
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Text peso="semi" style={{ flex: 1 }}>
                {o}
              </Text>
              {on ? <Check size={20} color={cor.acao} /> : null}
            </View>
          </Opcao>
        );
      })}
      <Opcao
        selecionada={outro}
        onPress={() => {
          setOutro(true);
          if (opcoes.includes(valor)) onChange('');
        }}
      >
        <Text peso="semi" style={{ color: cor.texto2 }}>
          Outro motivo
        </Text>
      </Opcao>
      {outro ? <Campo rotulo="Motivo" value={valor} onChangeText={onChange} multiline maxLength={500} style={{ minHeight: 96, textAlignVertical: 'top' }} dica="Para falar em vez de digitar, toque no microfone do teclado." /> : null}
    </View>
  );
}

/** Janela de confirmação que sobe de baixo, com os botões no rodapé. */
export function Janela({ aberta, titulo, onFechar, children, rodape }: { aberta: boolean; titulo: string; onFechar: () => void; children: ReactNode; rodape: ReactNode }) {
  const insets = useSafeAreaInsets();
  const m = useMedidas();
  return (
    <Modal visible={aberta} transparent animationType="slide" onRequestClose={onFechar} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,15,75,0.45)' }}>
        <View
          style={{
            width: '100%',
            maxWidth: m.larguraMax,
            alignSelf: 'center',
            maxHeight: m.altura - insets.top - 24,
            backgroundColor: cor.card,
            borderTopLeftRadius: RAIO,
            borderTopRightRadius: RAIO,
            paddingBottom: insets.bottom + 12,
            paddingLeft: insets.left,
            paddingRight: insets.right,
          }}
        >
          <View style={{ paddingHorizontal: m.margem, paddingTop: m.margem, paddingBottom: 8 }}>
            <Text peso="negrito" accessibilityRole="header" style={{ fontSize: tamanho.lg, color: cor.marca }}>
              {titulo}
            </Text>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: m.margem, gap: 12, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          <View style={{ paddingHorizontal: m.margem, paddingTop: 8 }}>{rodape}</View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Abas<T extends string>({ valor, opcoes, onChange }: { valor: T; opcoes: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', alignSelf: 'flex-start', backgroundColor: cor.realce, borderRadius: RAIO, padding: 4, gap: 4 }}>
      {opcoes.map((o) => {
        const on = o.value === valor;
        return (
          <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 6, backgroundColor: on ? cor.card : 'transparent' }}>
            <Text peso={on ? 'semi' : 'regular'} style={{ color: on ? cor.marca : cor.texto2 }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const s = StyleSheet.create({
  cartao: { backgroundColor: cor.card, borderRadius: RAIO, padding: 16, ...sombraCartao },
  botao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: RAIO, paddingHorizontal: 16 },
  campo: { minHeight: 52, borderWidth: 1, borderRadius: RAIO, backgroundColor: cor.fundo, paddingHorizontal: 14, fontSize: 16, fontFamily: fonte.regular, color: cor.texto },
  opcao: { borderWidth: 2, borderRadius: RAIO, padding: 16 },
  linha: { flexDirection: 'row', alignItems: 'center' },
});
