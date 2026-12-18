import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Linking, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Aviso, Botao, Campo, Text, useMedidas } from '@/components/ui';
import { API_URL, ApiError } from '@/lib/api';
import { useSession } from '@/lib/sessao';
import { cor, RAIO, sombraCartao, tamanho } from '@/lib/tema';

/** Endereço da web (painel e "esqueci a senha"): o mesmo servidor, sem o /api. */
const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? API_URL.replace(/:5570\/api$/, ':5571').replace(/\/api$/, '');

export default function Entrar() {
  const insets = useSafeAreaInsets();
  const m = useMedidas();
  const { login, notice } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ver, setVer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});

  async function entrar() {
    setBusy(true);
    setErro(null);
    setCampos({});
    try {
      await login(email.trim(), password);
    } catch (e) {
      if (e instanceof ApiError) {
        setCampos(e.fields);
        setErro(e.message);
      } else setErro('Não foi possível entrar. Tente de novo.');
      setBusy(false);
    }
  }

  return (
    // edge-to-edge no Android: a janela não encolhe com o teclado, então o recuo é feito aqui nos dois sistemas
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: cor.marca }} behavior="padding">
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          width: '100%',
          maxWidth: 480,
          alignSelf: 'center',
          paddingTop: insets.top + (m.baixa ? 16 : 32),
          paddingBottom: insets.bottom + 16,
          paddingLeft: insets.left + (m.estreita ? 14 : 20),
          paddingRight: insets.right + (m.estreita ? 14 : 20),
          gap: m.baixa ? 20 : 28,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: 12 }}>
          <Image source={require('../../assets/simbolo-fundo-escuro.png')} style={{ width: m.baixa ? 52 : 64, height: m.baixa ? 51 : 63 }} accessibilityIgnoresInvertColors />
          <Text peso="negrito" style={{ color: cor.branco, fontSize: m.estreita ? tamanho.xl : tamanho.xxl, lineHeight: m.estreita ? 29 : 34 }}>
            Jornada registrada.{'\n'}
            <Text peso="negrito" style={{ color: cor.marcador, fontSize: m.estreita ? tamanho.xl : tamanho.xxl }}>
              Gestão simplificada.
            </Text>
          </Text>
        </View>

        <View style={{ backgroundColor: cor.card, borderRadius: RAIO, padding: m.estreita ? 16 : 20, gap: 16, ...sombraCartao }}>
          <View style={{ gap: 4 }}>
            <Text peso="negrito" accessibilityRole="header" style={{ fontSize: tamanho.xl, color: cor.marca }}>
              Entrar no PontoNexo
            </Text>
            <Text style={{ color: cor.texto2 }}>Use o e-mail e a senha que o seu empregador cadastrou.</Text>
          </View>
          {notice ? <Aviso tom="warn">{notice}</Aviso> : null}
          <Campo rotulo="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" erro={campos.email} />
          <View>
            <Campo rotulo="Senha" value={password} onChangeText={setPassword} secureTextEntry={!ver} autoComplete="current-password" textContentType="password" erro={campos.password} onSubmitEditing={entrar} style={{ paddingRight: 52 }} />
            <Pressable onPress={() => setVer(!ver)} accessibilityRole="button" accessibilityLabel={ver ? 'Esconder senha' : 'Mostrar senha'} hitSlop={8} style={{ position: 'absolute', right: 12, top: 38 }}>
              {ver ? <EyeOff size={22} color={cor.texto3} /> : <Eye size={22} color={cor.texto3} />}
            </Pressable>
          </View>
          {erro && !Object.keys(campos).length ? <Aviso tom="error">{erro}</Aviso> : null}
          <Botao variante="marca" alto ocupado={busy} desativado={!email || !password} onPress={entrar}>
            Entrar
          </Botao>
          <Pressable onPress={() => void Linking.openURL(`${WEB_URL}/recuperar-senha`)} accessibilityRole="link" hitSlop={8}>
            <Text peso="semi" style={{ color: cor.acao, textAlign: 'center' }}>
              Esqueci a senha
            </Text>
          </Pressable>
        </View>

        <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: tamanho.xs, textAlign: 'center', marginTop: 'auto' }}>Registro de ponto do trabalho doméstico · LC 150/2015, art. 12</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
