import { PRIVACY_NOTICE, PRIVACY_NOTICE_VERSION } from '@pontonexo/shared';
import { View } from 'react-native';
import { cor, tamanho } from '@/lib/tema';
import { Text } from './ui';

export function TextoPrivacidade() {
  return (
    <View style={{ gap: 16 }}>
      {PRIVACY_NOTICE.map((s) => (
        <View key={s.title} style={{ gap: 4 }}>
          <Text peso="negrito" style={{ color: cor.marca, fontSize: tamanho.md }}>
            {s.title}
          </Text>
          <Text style={{ color: cor.texto2 }}>{s.body}</Text>
        </View>
      ))}
      <Text style={{ color: cor.texto3, fontSize: tamanho.xs }}>Versão {PRIVACY_NOTICE_VERSION}</Text>
    </View>
  );
}
