import { formatCpf, GEO_STATUS_LABEL, PUNCH_TYPE_LABEL, type ReceiptView } from '@pontonexo/shared';
import * as Sharing from 'expo-sharing';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share2, ShieldCheck } from 'lucide-react-native';
import { Share, View } from 'react-native';
import { Aviso, Botao, Carregando, Erro, Tela, Text } from '@/components/ui';
import { baixarArquivo, errorMessage } from '@/lib/api';
import { useResource } from '@/lib/hooks';
import { cor, RAIO, sombraCartao, tamanho } from '@/lib/tema';

function Linha({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 8, borderTopWidth: 1, borderTopColor: cor.borda }}>
      <Text style={{ color: cor.texto3 }}>{k}</Text>
      <Text peso="semi" style={{ flexShrink: 1, textAlign: 'right' }}>
        {v}
      </Text>
    </View>
  );
}

function Rotulo({ children }: { children: string }) {
  return (
    <Text peso="negrito" style={{ fontSize: tamanho.xs, color: cor.texto3, textTransform: 'uppercase', letterSpacing: 0.5 }}>
      {children}
    </Text>
  );
}

/** Comprovante de Registro de Ponto do Trabalhador, assinado pelo servidor. */
export default function Comprovante() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: r, error, loading, reload } = useResource<ReceiptView>(`/me/receipts/${id}`);
  const [enviando, setEnviando] = useState(false);
  const [erroPdf, setErroPdf] = useState<string | null>(null);

  if (loading && !r) return <Carregando />;
  if (!r)
    return (
      <View style={{ padding: 16 }}>
        <Erro mensagem={error?.message ?? 'Não foi possível carregar o comprovante.'} onTentar={reload} />
      </View>
    );

  const p = r.payload;
  const [data, horaLocal] = p.localTime.split(' ');
  const nsr = String(p.nsr).padStart(9, '0');

  return (
    <Tela>
      <View style={{ backgroundColor: cor.card, borderRadius: RAIO, padding: 16, gap: 14, ...sombraCartao }}>
        <View style={{ borderBottomWidth: 2, borderBottomColor: cor.marca, paddingBottom: 8 }}>
          <Text peso="negrito" style={{ color: cor.marca, fontSize: tamanho.md, textTransform: 'uppercase' }}>
            Comprovante de Registro de Ponto
          </Text>
          <Text style={{ color: cor.texto3, fontSize: tamanho.sm }}>do Trabalhador · nº {nsr}</Text>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderWidth: 1, borderColor: cor.borda, borderRadius: RAIO }}>
          {[
            ['Marcação', PUNCH_TYPE_LABEL[p.punchType]],
            ['Data', data ?? ''],
            ['Hora', horaLocal ?? ''],
            ['NSR', nsr],
          ].map(([k, v]) => (
            <View key={k} style={{ width: '50%', padding: 10 }}>
              <Rotulo>{k ?? ''}</Rotulo>
              <Text peso="semi" style={{ fontSize: tamanho.md, fontVariant: ['tabular-nums'] }}>
                {v}
              </Text>
            </View>
          ))}
        </View>

        <View style={{ gap: 2 }}>
          <Rotulo>Empregador</Rotulo>
          <Text peso="semi">{p.employer.name}</Text>
          <Text>CPF {formatCpf(p.employer.document)}</Text>
        </View>
        <View style={{ gap: 2 }}>
          <Rotulo>Trabalhador</Rotulo>
          <Text peso="semi">{p.employee.name}</Text>
          <Text>CPF {formatCpf(p.employee.cpf)}</Text>
        </View>

        <View>
          <Rotulo>Detalhes da marcação</Rotulo>
          <Linha k="Local" v={p.location ?? 'Outro local'} />
          <Linha k="Localização no momento" v={GEO_STATUS_LABEL[p.geoStatus]} />
          <Linha k="Origem" v={p.origin === 'online' ? 'Online, no momento da marcação' : 'Feita sem internet, enviada depois'} />
          {p.receivedLocalTime ? <Linha k="Recebida pelo servidor em" v={p.receivedLocalTime} /> : null}
          <Linha k="Fuso horário" v={p.timezone} />
        </View>

        <View style={{ borderWidth: 1, borderColor: cor.borda, borderRadius: RAIO, padding: 12, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={18} color={cor.acao} />
            <Text peso="negrito" accessibilityRole="header" style={{ color: cor.marca }}>
              Autenticidade
            </Text>
          </View>
          <Text>
            Código de verificação <Text peso="negrito" style={{ letterSpacing: 1 }}>{r.code}</Text>
          </Text>
          <Text style={{ fontSize: tamanho.xs, color: cor.texto3 }} selectable>
            Assinatura {r.algorithm} (chave {r.keyId}). Hash SHA-256: {r.hash}
          </Text>
        </View>
        <Text style={{ fontSize: tamanho.xs, color: cor.texto3 }}>
          {p.system.name} {p.system.version} · {p.system.modality}. Assinatura eletrônica do próprio sistema; não é certificado ICP-Brasil.
        </Text>
      </View>

      {erroPdf ? <Aviso tom="error">{erroPdf}</Aviso> : null}
      <Botao
        variante="marca"
        alto
        ocupado={enviando}
        icone={<Share2 size={20} color={cor.branco} />}
        onPress={async () => {
          setEnviando(true);
          setErroPdf(null);
          try {
            // PDF assinado gerado pelo servidor; a lista do Android oferece WhatsApp, e-mail, Drive...
            const uri = await baixarArquivo(`/me/receipts/${id}/pdf`, `comprovante-ponto-${nsr}.pdf`);
            await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `Comprovante de ponto nº ${nsr}`, UTI: 'com.adobe.pdf' });
          } catch (e) {
            setErroPdf(errorMessage(e));
          } finally {
            setEnviando(false);
          }
        }}
      >
        Enviar comprovante (PDF)
      </Botao>
      <Botao
        variante="fantasma"
        onPress={() =>
          void Share.share({
            message: `Comprovante de ponto PontoNexo\n${PUNCH_TYPE_LABEL[p.punchType]} em ${p.localTime}\nNSR ${nsr}\nCódigo de verificação: ${r.code}`,
          })
        }
      >
        Enviar só o código de verificação
      </Botao>
    </Tela>
  );
}
