import { Check, Printer, Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { errorMessage } from '@/lib/api';
import { buscarEspelho, compartilharEspelho, descreverPeriodo, imprimirEspelho, type Periodo } from '@/lib/espelho';
import { cor, tamanho } from '@/lib/tema';
import { Aviso, Botao, Janela, Opcao, Text } from './ui';

/**
 * Guardar ou enviar o espelho de ponto: escolhe o período e manda pelo WhatsApp, e-mail, Drive...
 * (lista de compartilhamento do celular) ou imprime.
 */
export function EnviarEspelho({ aberta, onFechar, opcoes, nome }: { aberta: boolean; onFechar: () => void; opcoes: Periodo[]; nome: string }) {
  const [escolha, setEscolha] = useState(0);
  const [ocupado, setOcupado] = useState<'enviar' | 'imprimir' | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const periodo = opcoes[Math.min(escolha, opcoes.length - 1)];

  async function fazer(acao: 'enviar' | 'imprimir') {
    if (!periodo) return;
    setOcupado(acao);
    setErro(null);
    try {
      const html = await buscarEspelho(periodo);
      if (acao === 'enviar') await compartilharEspelho(html, periodo, nome);
      else await imprimirEspelho(html);
    } catch (e) {
      setErro(errorMessage(e));
    } finally {
      setOcupado(null);
    }
  }

  return (
    <Janela
      aberta={aberta}
      titulo="Guardar ou enviar meus registros"
      onFechar={onFechar}
      rodape={
        <View style={{ gap: 8 }}>
          <Botao alto variante="marca" icone={<Share2 size={20} color={cor.branco} />} ocupado={ocupado === 'enviar'} desativado={ocupado !== null} onPress={() => void fazer('enviar')}>
            Enviar PDF
          </Botao>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Botao variante="secundario" style={{ flex: 1 }} icone={<Printer size={18} color={cor.marca} />} ocupado={ocupado === 'imprimir'} desativado={ocupado !== null} onPress={() => void fazer('imprimir')}>
              Imprimir
            </Botao>
            <Botao variante="secundario" style={{ flex: 1 }} desativado={ocupado !== null} onPress={onFechar}>
              Fechar
            </Botao>
          </View>
        </View>
      }
    >
      <Text style={{ color: cor.texto2 }}>Escolha o período. O documento é o espelho de ponto oficial do sistema, com seus horários, totais e ajustes.</Text>
      <View style={{ gap: 8 }}>
        {opcoes.map((p, i) => {
          const on = i === escolha;
          return (
            <Opcao key={`${p.from}-${p.to}-${p.rotulo}`} selecionada={on} onPress={() => setEscolha(i)} rotulo={`${p.rotulo}, ${descreverPeriodo(p)}`}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text peso="semi">{p.rotulo}</Text>
                  <Text style={{ fontSize: tamanho.sm, color: cor.texto3 }}>{descreverPeriodo(p)}</Text>
                </View>
                {on ? <Check size={20} color={cor.acao} /> : null}
              </View>
            </Opcao>
          );
        })}
      </View>
      <Text style={{ fontSize: tamanho.sm, color: cor.texto3 }}>“Enviar PDF” abre a lista do celular: WhatsApp, e-mail, Drive, Telegram ou salvar no aparelho. Precisa de internet para montar o documento.</Text>
      {erro ? <Aviso tom="error">{erro}</Aviso> : null}
    </Janela>
  );
}
