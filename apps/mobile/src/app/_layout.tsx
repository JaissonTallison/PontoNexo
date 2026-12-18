import { IBMPlexSans_400Regular, IBMPlexSans_500Medium, IBMPlexSans_600SemiBold, IBMPlexSans_700Bold, useFonts } from '@expo-google-fonts/ibm-plex-sans';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider, useSession } from '@/lib/sessao';
import { cor, fonte } from '@/lib/tema';

void SplashScreen.preventAutoHideAsync();

/** Abertura com o logo (símbolo e nome) enquanto o app carrega fontes e sessão. */
function Abertura() {
  const { width } = useWindowDimensions();
  const largura = Math.min(260, Math.round(width * 0.68));
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: cor.marca, alignItems: 'center', justifyContent: 'center', gap: 40 }}>
      <Image source={require('../../assets/splash.png')} style={{ width: largura, height: Math.round((largura * 152) / 260) }} resizeMode="contain" accessibilityLabel="PontoNexo" />
      <ActivityIndicator color={cor.marcador} />
    </View>
  );
}

function Navegacao() {
  const { status, me } = useSession();
  const logado = status === 'in';
  const ciente = Boolean(me?.privacyAcknowledged);
  // o logo fica pelo menos um instante na tela, para a abertura não piscar
  const [minimo, setMinimo] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMinimo(true), 900);
    return () => clearTimeout(t);
  }, []);
  if (status === 'loading' || !minimo) return <Abertura />;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: cor.marca },
        headerTintColor: cor.branco,
        headerTitleStyle: { fontFamily: fonte.negrito },
        contentStyle: { backgroundColor: cor.fundo },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Protected guard={logado && ciente}>
        <Stack.Screen name="(abas)" options={{ headerShown: false }} />
        <Stack.Screen name="pedido" options={{ title: 'Pedir ajuste' }} />
        <Stack.Screen name="comprovante/[id]" options={{ title: 'Comprovante' }} />
        <Stack.Screen name="senha" options={{ title: 'Trocar senha' }} />
        <Stack.Screen name="ajuda" options={{ title: 'Como usar o app' }} />
      </Stack.Protected>
      <Stack.Protected guard={logado && !ciente}>
        <Stack.Screen name="privacidade" options={{ title: 'Seus dados' }} />
      </Stack.Protected>
      <Stack.Protected guard={!logado}>
        <Stack.Screen name="entrar" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsOk] = useFonts({ IBMPlexSans_400Regular, IBMPlexSans_500Medium, IBMPlexSans_600SemiBold, IBMPlexSans_700Bold });
  if (!fontsOk)
    return (
      <>
        <StatusBar style="light" />
        <Abertura />
      </>
    );
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="light" />
        <Navegacao />
      </SessionProvider>
    </SafeAreaProvider>
  );
}
