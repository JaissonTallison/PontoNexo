import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { TextoPrivacidade } from '@/components/privacidade';
import { Aviso, Botao, Cartao, Tela, Text, Titulo } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/sessao';
import { cor } from '@/lib/tema';

/** Aviso de privacidade (LGPD) no primeiro acesso. É ciência, não consentimento: o registro de jornada é obrigação legal. */
export default function Privacidade() {
  const { reload } = useSession();
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  return (
    <Tela>
      <View style={{ gap: 4 }}>
        <Titulo>Como seus dados são usados</Titulo>
        <Text style={{ color: cor.texto2 }}>Leia antes de usar o registro de ponto. Isto é um aviso, não um pedido de consentimento: o registro de jornada é obrigação legal do empregador.</Text>
      </View>
      <Cartao>
        <TextoPrivacidade />
      </Cartao>
      {erro ? <Aviso tom="error">{erro}</Aviso> : null}
      <Botao
        alto
        ocupado={busy}
        icone={<Check size={20} color={cor.branco} />}
        onPress={async () => {
          setBusy(true);
          try {
            await api.post('/me/privacy/acknowledge');
            await reload();
          } catch (e) {
            setErro(errorMessage(e));
            setBusy(false);
          }
        }}
      >
        Li e estou ciente
      </Botao>
    </Tela>
  );
}
