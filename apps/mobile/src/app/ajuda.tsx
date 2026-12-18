import * as Speech from 'expo-speech';
import { CalendarDays, CircleHelp, Clock, FileCheck2, MapPin, Volume2, WifiOff, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { Tela, Text } from '@/components/ui';
import { cor, RAIO, sombraCartao, tamanho } from '@/lib/tema';

const PASSOS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Clock, title: 'Marcar o ponto', text: 'Na tela Ponto, toque no bloco colorido que diz “Toque aqui”. São 4 passos no dia: 1 Entrada, 2 Pausa, 3 Volta e 4 Saída. Confira a hora e toque em “Sim, registrar”.' },
  { icon: MapPin, title: 'Localização', text: 'Na hora de marcar, o app confere pelo GPS se você está perto do local de trabalho, mesmo sem Wi-Fi. A distância permitida é definida pelo seu empregador. Se não conseguir marcar, peça o ajuste em “Pedidos”.' },
  { icon: WifiOff, title: 'Sem internet', text: 'Pode marcar mesmo assim: a localização vem do GPS. O app guarda no celular e envia sozinho quando a internet voltar.' },
  { icon: CircleHelp, title: 'Esqueci de marcar', text: 'Em “Pedidos”, toque em “Pedir ajuste”, responda as perguntas e envie. Seu empregador analisa e a resposta aparece em “Pedidos”.' },
  { icon: CalendarDays, title: 'Ver meus horários', text: 'Em “Registros” aparecem todos os dias do mês, com as horas trabalhadas.' },
  { icon: FileCheck2, title: 'Comprovante', text: 'Toda marcação gera um comprovante. Toque num bloco já feito (esmaecido) ou num dia em “Registros” para ver e compartilhar.' },
];

/** Passo a passo com o botão "Ouvir" (voz do próprio celular). */
export default function Ajuda() {
  return (
    <Tela>
      {PASSOS.map(({ icon: Icon, title, text }, i) => (
        <View key={title} style={{ flexDirection: 'row', gap: 12, backgroundColor: cor.card, borderRadius: RAIO, padding: 16, ...sombraCartao }}>
          <Icon size={26} color={cor.marca} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text peso="negrito" style={{ fontSize: tamanho.md }}>
              {i + 1}. {title}
            </Text>
            <Text style={{ color: cor.texto2 }}>{text}</Text>
            <Pressable
              onPress={() => {
                Speech.stop();
                Speech.speak(`${title}. ${text}`, { language: 'pt-BR' });
              }}
              accessibilityRole="button"
              accessibilityLabel={`Ouvir: ${title}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 4, paddingVertical: 6 }}
            >
              <Volume2 size={18} color={cor.acao} />
              <Text peso="semi" style={{ color: cor.acao }}>
                Ouvir
              </Text>
            </Pressable>
          </View>
        </View>
      ))}
    </Tela>
  );
}
