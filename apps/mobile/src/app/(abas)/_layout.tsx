import { router, Tabs } from 'expo-router';
import { Bell, CalendarDays, Clock, Inbox, UserRound } from 'lucide-react-native';
import { Image, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NaAbaContext, Text, useMedidas } from '@/components/ui';
import { PontoProvider, usePonto } from '@/lib/ponto';
import { hora } from '@/lib/formato';
import { useServerClock } from '@/lib/hooks';
import { useMe } from '@/lib/sessao';
import { cor, fonte, tamanho } from '@/lib/tema';

function Cabecalho() {
  const insets = useSafeAreaInsets();
  const m = useMedidas();
  const me = useMe();
  const { data } = usePonto();
  const tz = data?.timezone ?? me.timezone;
  const agora = useServerClock(data?.serverTime ?? null);
  const avisos = (data?.pendingAcknowledgements ?? 0) + (data?.unseenDecisions ?? 0);
  const primeiroNome = me.user.name.replace(/\(.*?\)/g, '').trim().split(/\s+/)[0] ?? '';
  return (
    <View style={{ backgroundColor: cor.marca, paddingTop: insets.top + 6, paddingBottom: 8, paddingLeft: m.margem + insets.left, paddingRight: m.margem - 6 + insets.right, flexDirection: 'row', alignItems: 'center', gap: m.estreita ? 8 : 12 }}>
      <Image source={require('../../../assets/simbolo-fundo-escuro.png')} style={{ width: m.estreita ? 30 : 36, height: m.estreita ? 29 : 35 }} accessibilityIgnoresInvertColors />
      <View style={{ flex: 1 }}>
        <Text peso="negrito" numberOfLines={1} style={{ color: cor.branco, fontSize: tamanho.md }}>
          Olá, {primeiroNome}
        </Text>
        {/* hora certa (do servidor) embaixo do nome; a data fica à direita */}
        <Text peso="negrito" accessibilityLabel={`Hora certa ${hora(agora.toISOString(), tz)}`} maxFontSizeMultiplier={1.15} style={{ color: cor.branco, fontSize: m.estreita ? 21 : 24, lineHeight: m.estreita ? 25 : 28, fontVariant: ['tabular-nums'] }}>
          {hora(agora.toISOString(), tz)}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }} accessible accessibilityLabel={new Intl.DateTimeFormat('pt-BR', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' }).format(agora)}>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ color: 'rgba(255,255,255,0.8)', fontSize: tamanho.sm, textTransform: 'capitalize' }}>
          {new Intl.DateTimeFormat('pt-BR', { timeZone: tz, weekday: 'long' }).format(agora)}
        </Text>
        <Text peso="negrito" numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ color: cor.branco, fontSize: tamanho.md }}>
          {new Intl.DateTimeFormat('pt-BR', { timeZone: tz, day: 'numeric', month: 'short' }).format(agora).replace('.', '').replace(' de ', ' ')}
        </Text>
      </View>
      <Pressable
        onPress={() => router.navigate('/pedidos')}
        accessibilityRole="button"
        accessibilityLabel={avisos ? `${avisos} ${avisos === 1 ? 'aviso novo' : 'avisos novos'}` : 'Avisos'}
        hitSlop={8}
        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
      >
        <Bell size={24} color={cor.branco} />
        {avisos ? (
          <View style={{ position: 'absolute', top: 4, right: 2, minWidth: 18, height: 18, borderRadius: 6, backgroundColor: cor.marcador, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
            <Text peso="negrito" style={{ color: cor.marca, fontSize: 11 }}>
              {avisos}
            </Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

/**
 * Barra de abas: altura da área de toque fixa (56 dp) mais o espaço real da barra de navegação do Android,
 * que muda entre gestos (≈ 16–24 dp) e os 3 botões (≈ 48 dp). Assim não sobra faixa vazia nem fica nada embaixo dos botões.
 */
export default function AbasLayout() {
  const insets = useSafeAreaInsets();
  const m = useMedidas();
  // folga extra para o nome da aba não encostar na borda/gesto do celular
  const base = (insets.bottom > 0 ? insets.bottom : 0) + 10;
  return (
    <PontoProvider>
      <NaAbaContext.Provider value>
      <Tabs
        screenOptions={{
          header: () => <Cabecalho />,
          sceneStyle: { backgroundColor: cor.fundo },
          tabBarHideOnKeyboard: true,
          tabBarStyle: { backgroundColor: cor.marca, borderTopWidth: 0, elevation: 0, height: 58 + base, paddingTop: 6, paddingBottom: base, paddingLeft: insets.left, paddingRight: insets.right },
          tabBarItemStyle: { paddingVertical: 2 },
          tabBarActiveTintColor: cor.marcador,
          tabBarInactiveTintColor: 'rgba(255,255,255,0.85)',
          tabBarLabelStyle: { fontFamily: fonte.semi, fontSize: m.estreita ? 11.5 : 12.5, marginTop: 2 },
          tabBarAllowFontScaling: false,
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Ponto', tabBarIcon: ({ color }) => <Clock size={24} color={color} /> }} />
        <Tabs.Screen name="registros" options={{ title: 'Registros', tabBarIcon: ({ color }) => <CalendarDays size={24} color={color} /> }} />
        <Tabs.Screen name="pedidos" options={{ title: 'Pedidos', tabBarIcon: ({ color }) => <Inbox size={24} color={color} /> }} />
        <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: ({ color }) => <UserRound size={24} color={color} /> }} />
      </Tabs>
      </NaAbaContext.Provider>
    </PontoProvider>
  );
}
