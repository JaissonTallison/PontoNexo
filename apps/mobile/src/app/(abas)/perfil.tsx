import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { ChevronRight, CircleHelp, KeyRound, LogOut, ShieldCheck, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { TextoPrivacidade } from '@/components/privacidade';
import { Botao, Cartao, Tela, Text } from '@/components/ui';
import { iniciais } from '@/lib/formato';
import { useMe, useSession } from '@/lib/sessao';
import { cor, RAIO, sombraCartao, tamanho } from '@/lib/tema';

function Item({ href, onPress, icon: Icon, title, hint, last }: { href?: Href; onPress?: () => void; icon: LucideIcon; title: string; hint: string; last?: boolean }) {
  return (
    <Pressable
      onPress={onPress ?? (() => href && router.push(href))}
      accessibilityRole="button"
      style={({ pressed }) => ({ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: pressed ? cor.realce : cor.card, borderBottomWidth: last ? 0 : 1, borderBottomColor: cor.borda })}
    >
      <Icon size={24} color={cor.marca} />
      <View style={{ flex: 1 }}>
        <Text peso="semi" style={{ fontSize: tamanho.md }}>
          {title}
        </Text>
        <Text style={{ fontSize: tamanho.sm, color: cor.texto3 }}>{hint}</Text>
      </View>
      <ChevronRight size={20} color={cor.bordaForte} />
    </Pressable>
  );
}

export default function Perfil() {
  const me = useMe();
  const { logout } = useSession();
  const [saindo, setSaindo] = useState(false);
  const [verPrivacidade, setVerPrivacidade] = useState(false);

  return (
    <Tela>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: cor.marca, borderRadius: RAIO, padding: 20, ...sombraCartao }}>
        <View style={{ width: 56, height: 56, borderRadius: RAIO, backgroundColor: cor.marcador, alignItems: 'center', justifyContent: 'center' }}>
          <Text peso="negrito" style={{ fontSize: tamanho.xl, color: cor.marca }}>
            {iniciais(me.user.name)}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text peso="negrito" numberOfLines={1} style={{ color: cor.branco, fontSize: tamanho.lg }}>
            {me.user.name}
          </Text>
          <Text numberOfLines={1} style={{ color: 'rgba(255,255,255,0.8)', fontSize: tamanho.sm }}>
            {me.user.email}
          </Text>
          <Text numberOfLines={1} style={{ color: 'rgba(255,255,255,0.8)', fontSize: tamanho.sm }}>
            {me.active?.employerName}
          </Text>
        </View>
      </View>

      <View style={{ borderRadius: RAIO, overflow: 'hidden', ...sombraCartao }}>
        <Item href="/senha" icon={KeyRound} title="Trocar senha" hint="Crie uma senha nova para entrar" />
        <Item onPress={() => setVerPrivacidade(!verPrivacidade)} icon={ShieldCheck} title="Meus dados e privacidade" hint="Como seus dados são usados" />
        <Item href="/ajuda" icon={CircleHelp} title="Como usar o app" hint="Passo a passo simples" last />
      </View>

      {verPrivacidade ? (
        <Cartao>
          <TextoPrivacidade />
        </Cartao>
      ) : null}

      <Botao
        variante="perigo"
        alto
        ocupado={saindo}
        icone={<LogOut size={20} color={cor.branco} />}
        onPress={async () => {
          setSaindo(true);
          await logout();
        }}
      >
        Sair do app
      </Botao>
      <Text style={{ textAlign: 'center', color: cor.texto3, fontSize: tamanho.xs }}>PontoNexo {Constants.expoConfig?.version ?? ''} · registro eletrônico de jornada (LC 150/2015)</Text>
    </Tela>
  );
}
