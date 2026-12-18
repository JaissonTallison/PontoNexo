import { localDate, localToInstant, type CorrectionKind, type PunchType, type PunchView } from '@pontonexo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { Ban, CalendarX, Clock3, PencilLine, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { CampoDataHora } from '@/components/data-hora';
import { Aviso, Botao, Carregando, MotivosRapidos, Opcao, Tela, Text, Titulo } from '@/components/ui';
import { api, firstFieldError } from '@/lib/api';
import { dataBR, hojeLocal, hora, NOME_MARCACAO } from '@/lib/formato';
import { useResource } from '@/lib/hooks';
import { useMe } from '@/lib/sessao';
import { cor, RAIO, tamanho } from '@/lib/tema';

type Caso = 'esqueci' | 'errado' | 'semquerer' | 'faltei';

const CASOS: { id: Caso; kind: CorrectionKind; title: string; hint: string; icon: LucideIcon }[] = [
  { id: 'esqueci', kind: 'include_punch', title: 'Esqueci de marcar', hint: 'Entrada, pausa, retorno ou saída que ficou sem registro', icon: Clock3 },
  { id: 'errado', kind: 'replace_time', title: 'Marquei no horário errado', hint: 'Toquei na hora errada ou marquei antes da hora', icon: PencilLine },
  { id: 'semquerer', kind: 'disregard_punch', title: 'Marquei sem querer', hint: 'Marcação a mais ou por engano: ela deixa de contar nas horas', icon: Ban },
  { id: 'faltei', kind: 'justify_absence', title: 'Faltei e tenho motivo', hint: 'Consulta médica, atestado ou combinado com o empregador', icon: CalendarX },
];
const isCaso = (v: unknown): v is Caso => CASOS.some((c) => c.id === v);

const MOTIVOS: Record<Caso, string[]> = {
  esqueci: ['Esqueci de marcar na hora', 'O celular estava sem bateria', 'Estava sem internet', 'O aplicativo não funcionou'],
  errado: ['Toquei no botão errado', 'Marquei antes da hora sem querer', 'O celular demorou e marcou atrasado'],
  semquerer: ['Toquei duas vezes sem querer', 'Marquei por engano', 'O celular marcou duas vezes'],
  faltei: ['Consulta médica, tenho atestado', 'Fiquei doente', 'Combinei a folga com o empregador', 'Problema de família'],
};

const TIPOS: PunchType[] = ['clock_in', 'break_start', 'break_end', 'clock_out'];

/** Assistente em 3 passos: o que aconteceu, os detalhes e o motivo. O empregador decide; o registro original nunca é apagado. */
export default function NovoPedido() {
  const me = useMe();
  const tz = me.timezone;
  const params = useLocalSearchParams<{ caso?: string; dia?: string }>();
  const inicial = isCaso(params.caso) ? params.caso : null;
  const [caso, setCaso] = useState<Caso | null>(inicial);
  const [passo, setPasso] = useState(inicial ? 2 : 1);
  const [dia, setDia] = useState(params.dia ?? hojeLocal(tz));
  const [tipo, setTipo] = useState<PunchType | null>(null);
  const [horario, setHorario] = useState('');
  const [alvo, setAlvo] = useState<PunchView | null>(null);
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [enviado, setEnviado] = useState(false);

  const marcacoes = useResource<PunchView[]>(caso === 'errado' || caso === 'semquerer' ? `/me/punches?month=${dia.slice(0, 7)}` : null);
  const doDia = (marcacoes.data ?? []).filter((p) => !p.disregarded && localDate(new Date(p.serverTime), tz) === dia);

  const passo2Ok = caso === 'faltei' ? Boolean(dia) : caso === 'esqueci' ? Boolean(dia && tipo && horario) : caso === 'semquerer' ? Boolean(alvo) : Boolean(alvo && horario);

  async function enviar() {
    if (!caso) return;
    setBusy(true);
    setErro(null);
    try {
      await api.post('/corrections', {
        kind: CASOS.find((c) => c.id === caso)!.kind,
        targetPunchId: caso === 'errado' || caso === 'semquerer' ? alvo?.id : null,
        proposedType: caso === 'esqueci' ? tipo : null,
        proposedTime: caso === 'faltei' || caso === 'semquerer' ? null : localToInstant(dia, horario, tz).toISOString(),
        absenceDate: caso === 'faltei' ? dia : null,
        reason: motivo,
      });
      setEnviado(true);
    } catch (e) {
      setErro(firstFieldError(e));
    } finally {
      setBusy(false);
    }
  }

  if (enviado) {
    return (
      <Tela>
        <View style={{ backgroundColor: cor.acao, borderRadius: RAIO, padding: 24, gap: 4 }}>
          <Text peso="negrito" style={{ color: cor.branco, fontSize: tamanho.xl, textAlign: 'center' }}>
            Pedido enviado
          </Text>
          <Text style={{ color: 'rgba(255,255,255,0.9)', textAlign: 'center' }}>Seu empregador vai analisar. Você recebe a resposta aqui no app.</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Botao variante="marca" alto style={{ flex: 1 }} onPress={() => router.dismissTo('/')}>
            Voltar ao ponto
          </Botao>
          <Botao variante="secundario" alto style={{ flex: 1 }} onPress={() => router.dismissTo('/pedidos')}>
            Ver meus pedidos
          </Botao>
        </View>
      </Tela>
    );
  }

  const resumo =
    caso === 'esqueci'
      ? `${tipo ? NOME_MARCACAO[tipo] : ''} no dia ${dataBR(dia)} às ${horario}`
      : caso === 'errado'
        ? `${alvo ? NOME_MARCACAO[alvo.type] : ''} de ${alvo ? hora(alvo.serverTime, tz) : ''} para ${horario}, dia ${dataBR(dia)}`
        : caso === 'semquerer'
          ? `Desconsiderar ${alvo ? `${NOME_MARCACAO[alvo.type]} das ${hora(alvo.serverTime, tz)}` : 'a marcação'}, dia ${dataBR(dia)}`
          : `Falta no dia ${dataBR(dia)}`;

  return (
    <Tela>
      <View>
        <Text peso="semi" style={{ color: cor.texto3, fontSize: tamanho.sm }}>
          Passo {passo} de 3
        </Text>
        <Titulo>{passo === 1 ? 'O que aconteceu?' : passo === 2 ? (caso === 'faltei' ? 'Qual dia você faltou?' : 'Conte os detalhes') : 'Confirme e envie'}</Titulo>
      </View>

      {passo === 1
        ? CASOS.map(({ id, title, hint, icon: Icon }) => (
            <Opcao
              key={id}
              selecionada={caso === id}
              rotulo={title}
              onPress={() => {
                setCaso(id);
                setAlvo(null);
                setTipo(null);
                setPasso(2);
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Icon size={26} color={cor.marca} />
                <View style={{ flex: 1 }}>
                  <Text peso="negrito" style={{ fontSize: tamanho.md }}>
                    {title}
                  </Text>
                  <Text style={{ fontSize: tamanho.sm, color: cor.texto3 }}>{hint}</Text>
                </View>
              </View>
            </Opcao>
          ))
        : null}

      {passo === 2 ? (
        <>
          <CampoDataHora
            rotulo="Qual dia?"
            modo="date"
            valor={dia}
            dia={dia}
            maximo={hojeLocal(tz)}
            onChange={(v) => {
              setDia(v);
              setAlvo(null);
            }}
          />

          {caso === 'esqueci' ? (
            <>
              <View style={{ gap: 8 }}>
                <Text peso="semi" style={{ color: cor.texto2, fontSize: tamanho.sm }}>
                  O que você esqueceu de marcar?
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {TIPOS.map((t) => (
                    <View key={t} style={{ width: '48.5%', flexGrow: 1 }}>
                      <Opcao selecionada={tipo === t} onPress={() => setTipo(t)} rotulo={NOME_MARCACAO[t]}>
                        <Text peso="negrito" style={{ textAlign: 'center', fontSize: tamanho.md }}>
                          {NOME_MARCACAO[t]}
                        </Text>
                      </Opcao>
                    </View>
                  ))}
                </View>
              </View>
              <CampoDataHora rotulo="Que horas foi?" modo="time" valor={horario} dia={dia} onChange={setHorario} />
            </>
          ) : null}

          {caso === 'errado' || caso === 'semquerer' ? (
            <>
              <Text peso="semi" style={{ color: cor.texto2, fontSize: tamanho.sm }}>
                {caso === 'semquerer' ? 'Qual marcação foi feita sem querer?' : 'Qual marcação está errada?'}
              </Text>
              {marcacoes.loading ? (
                <Carregando />
              ) : doDia.length ? (
                doDia.map((p) => (
                  <Opcao key={p.id} selecionada={alvo?.id === p.id} onPress={() => setAlvo(p)} rotulo={`${NOME_MARCACAO[p.type]} às ${hora(p.serverTime, tz)}`}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text peso="semi">{NOME_MARCACAO[p.type]}</Text>
                      <Text peso="negrito" style={{ fontVariant: ['tabular-nums'] }}>
                        {hora(p.serverTime, tz)}
                      </Text>
                    </View>
                  </Opcao>
                ))
              ) : (
                <Text style={{ color: cor.texto3 }}>Nenhuma marcação neste dia. Se você não marcou, volte e escolha “Esqueci de marcar”.</Text>
              )}
              {caso === 'semquerer' && alvo ? <Text style={{ fontSize: tamanho.sm, color: cor.texto2 }}>Ela deixa de contar nas suas horas. O registro original continua guardado.</Text> : null}
              {caso === 'errado' && alvo ? <CampoDataHora rotulo="Qual era o horário certo?" modo="time" valor={horario} dia={dia} onChange={setHorario} /> : null}
            </>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Botao variante="secundario" alto style={{ flex: 1 }} onPress={() => setPasso(1)}>
              Voltar
            </Botao>
            <Botao alto style={{ flex: 1 }} desativado={!passo2Ok} onPress={() => setPasso(3)}>
              Continuar
            </Botao>
          </View>
        </>
      ) : null}

      {passo === 3 ? (
        <>
          <View style={{ borderWidth: 1, borderColor: cor.borda, backgroundColor: cor.card, borderRadius: RAIO, padding: 16 }}>
            <Text style={{ fontSize: tamanho.sm, color: cor.texto3 }}>Você está pedindo</Text>
            <Text peso="negrito" style={{ fontSize: tamanho.md }}>
              {resumo}
            </Text>
          </View>
          {caso ? <MotivosRapidos titulo="Escolha o motivo" opcoes={MOTIVOS[caso]} valor={motivo} onChange={setMotivo} /> : null}
          <Text style={{ fontSize: tamanho.sm, color: cor.texto3 }}>Seu empregador analisa o pedido. O registro original não é apagado: o ajuste fica anotado junto.</Text>
          {erro ? <Aviso tom="error">{erro}</Aviso> : null}
          {motivo.trim().length > 0 && motivo.trim().length < 10 ? <Text style={{ fontSize: tamanho.sm, color: cor.texto3 }}>Escreva um pouco mais.</Text> : null}
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Botao variante="secundario" alto style={{ flex: 1 }} onPress={() => setPasso(2)}>
              Voltar
            </Botao>
            <Botao alto style={{ flex: 1 }} ocupado={busy} desativado={motivo.trim().length < 10} onPress={enviar}>
              Enviar pedido
            </Botao>
          </View>
        </>
      ) : null}
    </Tela>
  );
}
