import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import {
  evaluateGeofence,
  PRESENCE_BLOCKING,
  presenceBlockMessage,
  PUNCH_TYPE_LABEL,
  type AlertCode,
  type GeofenceEvaluation,
  type PunchContextView,
  type PunchCreateInput,
  type PunchResultView,
  type PunchType,
  type PunchView,
} from '@pontonexo/shared';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Check, MapPin, MapPinOff } from 'lucide-react-native';
import { GradePonto, RegistrosDoDia, trabalhadoHoje } from '@/components/grade-ponto';
import { Aviso, Botao, Carregando, Erro, Janela, MotivosRapidos, Tela, Text } from '@/components/ui';
import { api, ApiError, errorMessage } from '@/lib/api';
import { hm, hora } from '@/lib/formato';
import { capturarPosicao, type Captura } from '@/lib/localizacao';
import { useOnline, useServerClock } from '@/lib/hooks';
import { offlineQueue, type PendingAttempt } from '@/lib/offline';
import { useMe } from '@/lib/sessao';
import { usePonto } from '@/lib/ponto';
import { cor, RAIO, tamanho } from '@/lib/tema';

const CTX_KEY = 'pn_ctx';
/** Diferença servidor − celular (ms), medida na última vez em que o app falou com o servidor. */
const OFFSET_KEY = 'pn_offset';

const PRECISA_MOTIVO: GeofenceEvaluation['status'][] = ['outside', 'low_accuracy', 'unavailable', 'denied'];

const TEXTO_LOCAL: Record<GeofenceEvaluation['status'], string> = {
  inside: 'Você está no local de trabalho.',
  outside: 'Parece que você está fora do local de trabalho.',
  low_accuracy: 'O sinal do GPS está fraco agora.',
  unavailable: 'Não conseguimos ver sua localização.',
  denied: 'A localização está bloqueada no celular.',
  no_geofence: 'Este local não usa verificação de localização.',
};

const MOTIVOS_FORA = ['Fui fazer compras para a casa', 'Levei ou busquei alguém da família', 'Estou trabalhando em outro endereço da família', 'Saí para resolver algo pedido pelo empregador'];
const MOTIVOS_GPS = ['Estou no trabalho, mas o GPS não funcionou', 'O sinal do celular está fraco aqui', 'Não consegui ligar a localização do celular'];

const PERGUNTA: Record<PunchType, string> = {
  clock_in: 'Registrar sua ENTRADA agora?',
  break_start: 'Começar a PAUSA agora?',
  break_end: 'Voltar da pausa agora?',
  clock_out: 'Registrar sua SAÍDA agora?',
};

const FEITO: Record<PunchType, string> = {
  clock_in: 'Entrada registrada',
  break_start: 'Pausa registrada',
  break_end: 'Retorno registrado',
  clock_out: 'Saída registrada',
};

type Copia = Pick<PunchContextView, 'state' | 'allowedNext' | 'locations' | 'timezone' | 'requirePresence'>;

interface Bloqueio {
  titulo: string;
  texto: string;
  /** localização negada: oferece abrir as configurações do app */
  configurar: boolean;
}

/** Texto curto do local para a janela de confirmação. */
function textoDistancia(av: GeofenceEvaluation | null, nome: string | null): string | null {
  if (!av || !nome) return null;
  if (av.status === 'inside') return av.distanceM !== null && av.distanceM > 0 ? `${nome} · você está a ${av.distanceM} m` : nome;
  if (av.status === 'no_geofence') return nome;
  return null;
}

/** O que fazer agora, em uma frase grande e uma linha de apoio. */
function instrucao(ctx: PunchContextView | null, permitidos: PunchType[], tz: string): { titulo: string; detalhe: string | null } {
  const validas = (ctx?.today ?? []).filter((p) => !p.disregarded);
  const ultima: PunchView | undefined = validas.at(-1);
  if (permitidos.includes('clock_in')) {
    if (ultima?.type === 'clock_out') return { titulo: `Dia encerrado às ${hora(ultima.serverTime, tz)}`, detalhe: 'Bom descanso! Amanhã, comece pelo 1.' };
    return { titulo: 'Chegou? Toque em 1 · Entrada', detalhe: null };
  }
  if (permitidos.includes('break_end')) return { titulo: 'Em pausa. Voltou? Toque em 3', detalhe: `Pausa desde ${hora(ultima?.serverTime, tz)}` };
  const entrada = validas.find((p) => p.type === 'clock_in')?.serverTime ?? ctx?.includedToday?.find((a) => a.type === 'clock_in')?.time;
  return { titulo: 'Trabalhando', detalhe: `Desde ${hora(entrada ?? ultima?.serverTime, tz)}. Toque em 2 para pausar ou em 4 para encerrar.` };
}

export default function Ponto() {
  const { data: ctx, error, loading, reload } = usePonto();
  const online = useOnline();
  const now = useServerClock(ctx?.serverTime ?? null);
  const [copia, setCopia] = useState<Copia | null>(null);
  const view = ctx ?? (copia ? { ...copia, today: [] as PunchView[] } : null);
  const tz = view?.timezone ?? 'America/Sao_Paulo';

  /** null = ainda não escolheu (usa o primeiro local liberado); '' = "Outro lugar" */
  const [escolhido, setLocationId] = useState<string | null>(null);
  const locationId = escolhido ?? view?.locations[0]?.id ?? '';
  const [step, setStep] = useState<'idle' | 'locating' | 'confirm' | 'blocked' | 'sending'>('idle');
  const [precisao, setPrecisao] = useState<number | null>(null);
  const [bloqueio, setBloqueio] = useState<Bloqueio | null>(null);
  const [type, setType] = useState<PunchType | null>(null);
  const [captura, setCaptura] = useState<Captura | null>(null);
  const [motivo, setMotivo] = useState('');
  const [alertasServidor, setAlertasServidor] = useState<{ code: AlertCode; detail: string | null }[]>([]);
  const [mensagem, setMensagem] = useState<{ tone: 'ok' | 'warn' | 'error'; text: string } | null>(null);
  const [resultado, setResultado] = useState<PunchResultView | null>(null);
  const [pendentes, setPendentes] = useState<PendingAttempt[]>([]);

  // cópia local do contexto para conseguir marcar sem internet
  useEffect(() => {
    if (ctx) void AsyncStorage.setItem(OFFSET_KEY, String(Math.round(Date.parse(ctx.serverTime) - Date.now())));
    if (ctx) void AsyncStorage.setItem(CTX_KEY, JSON.stringify({ state: ctx.state, allowedNext: ctx.allowedNext, locations: ctx.locations, timezone: ctx.timezone, requirePresence: ctx.requirePresence }));
    else
      void AsyncStorage.getItem(CTX_KEY)
        .then((raw) => raw && setCopia(JSON.parse(raw) as Copia))
        .catch(() => undefined);
  }, [ctx]);

  useFocusEffect(reload);

  const userId = useMe().user.id;
  /** Só as marcações deste usuário (num celular compartilhado, as de outra pessoa ficam guardadas para ela). */
  const minhas = useCallback(async () => (await offlineQueue.list()).filter((a) => a.userId === userId), [userId]);
  const atualizarPendentes = useCallback(async () => setPendentes(await minhas()), [minhas]);

  /** Envia o que ficou guardado sem internet; cada item só sai da fila quando o servidor confirma. */
  const enviarPendentes = useCallback(async () => {
    for (const a of await minhas()) {
      try {
        await api.post<PunchResultView>('/me/punches', a.input);
        await offlineQueue.remove(a.input.clientRequestId);
      } catch (e) {
        // sem internet ou sessão vencida: a marcação continua na fila, sem erro, e sai no próximo envio
        if (e instanceof ApiError && (e.status === 0 || e.status === 401)) break;
        await offlineQueue.add({ ...a, lastError: errorMessage(e) });
      }
    }
    await atualizarPendentes();
    reload();
  }, [atualizarPendentes, minhas, reload]);

  useEffect(() => {
    void minhas().then(setPendentes);
  }, [minhas]);
  // ao voltar a internet, espera a conexão firmar antes de enviar a fila
  useEffect(() => {
    if (!online) return;
    const t = setTimeout(() => void enviarPendentes(), 1500);
    return () => clearTimeout(t);
  }, [online, enviarPendentes]);

  const exigePresenca = view?.requirePresence ?? false;
  const local = view?.locations.find((l) => l.id === locationId) ?? null;
  const avaliacao = useMemo(() => (captura ? evaluateGeofence(captura.outcome, captura.position, local?.geofence ?? null) : null), [captura, local]);
  const precisaMotivo = Boolean((avaliacao && PRECISA_MOTIVO.includes(avaliacao.status)) || !locationId || alertasServidor.length);

  async function comecar(t: PunchType) {
    setType(t);
    setMensagem(null);
    setResultado(null);
    setAlertasServidor([]);
    setMotivo('');
    setBloqueio(null);
    setPrecisao(null);
    setStep('locating');
    const area = local?.kind === 'travel' ? null : (local?.geofence ?? null);
    // a regra do empregador pode ter mudado com o app aberto: busca a atual junto com a posição
    const atual = online ? api.get<PunchContextView>('/me/punch-context').catch(() => null) : Promise.resolve(null);
    const c = await capturarPosicao(area, setPrecisao);
    setCaptura(c);
    const fresco = await atual;
    if (fresco) reload();
    const exige = fresco?.requirePresence ?? exigePresenca;
    if (c.falsa) {
      setBloqueio({ titulo: 'Localização falsa detectada', texto: 'O celular está usando um app que altera a localização. Desligue esse app para marcar o ponto.', configurar: false });
      setStep('blocked');
      return;
    }
    if (exige) {
      if (!local) {
        setBloqueio({ titulo: 'Nenhum local liberado', texto: 'Seu empregador ainda não liberou um local de trabalho para você. Fale com ele.', configurar: false });
        setStep('blocked');
        return;
      }
      if (area) {
        const av = evaluateGeofence(c.outcome, c.position, area);
        if (PRESENCE_BLOCKING.has(av.status)) {
          setBloqueio({
            titulo: av.status === 'outside' ? 'Você está fora da área' : av.status === 'denied' ? 'Localização bloqueada' : 'Não achamos sua localização',
            texto: presenceBlockMessage(av.status, { locationName: local.name, radiusM: area.radiusM, distanceM: av.distanceM }),
            configurar: av.status === 'denied',
          });
          setStep('blocked');
          return;
        }
      }
    }
    setStep('confirm');
  }

  async function confirmar() {
    if (!type || !captura) return;
    const rede = await NetInfo.fetch().catch(() => null);
    const input: PunchCreateInput = {
      clientRequestId: Crypto.randomUUID(),
      type,
      locationId: locationId || null,
      positionOutcome: captura.outcome,
      position: captura.position,
      deviceTime: new Date().toISOString(),
      deviceTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? null,
      offline: false,
      networkType: rede?.type ?? null,
      justification: motivo.trim() || null,
    };
    setStep('sending');
    try {
      const r = await api.post<PunchResultView>('/me/punches', input);
      setResultado(r);
      setStep('idle');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      reload();
    } catch (e) {
      if (e instanceof ApiError && e.status === 0) {
        const salvo = await AsyncStorage.getItem(OFFSET_KEY).catch(() => null);
        const deviceClockOffsetMs = salvo !== null && Number.isFinite(Number(salvo)) && Math.abs(Number(salvo)) < 6 * 86_400_000 ? Number(salvo) : null;
        await offlineQueue.add({ userId, input: { ...input, offline: true, deviceClockOffsetMs }, createdAt: input.deviceTime, lastError: null });
        await atualizarPendentes();
        setStep('idle');
        setMensagem({ tone: 'warn', text: 'Sem internet agora. Guardamos no celular e enviamos sozinho quando a internet voltar. Vale a hora em que você tocou, mas só fica registrado quando enviar.' });
        return;
      }
      if (e instanceof ApiError && e.code === 'JUSTIFICATION_REQUIRED') {
        setAlertasServidor((e.body.alerts as { code: AlertCode; detail: string | null }[]) ?? []);
        setStep('confirm');
        return;
      }
      if (e instanceof ApiError && (e.code === 'OUTSIDE_AREA' || e.code === 'LOCATION_NOT_ALLOWED')) {
        setBloqueio({ titulo: e.code === 'OUTSIDE_AREA' ? 'Você está fora da área' : 'Local não liberado', texto: e.message, configurar: false });
        setStep('blocked');
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }
      setStep('idle');
      setMensagem({ tone: 'error', text: errorMessage(e) });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      reload();
    }
  }

  if (loading && !view) return <Carregando />;
  if (!view)
    return (
      <View style={{ padding: 16 }}>
        <Erro mensagem={error?.message ?? 'Não foi possível carregar.'} onTentar={reload} />
      </View>
    );

  const avisos = ctx?.pendingAcknowledgements ?? 0;
  const guia = instrucao(ctx, view.allowedNext, tz);
  const aguardando = pendentes.filter((a) => !a.lastError);
  const recusadas = pendentes.filter((a) => a.lastError);
  const motivos = avaliacao?.status === 'outside' || !locationId ? { titulo: 'Por que você está fora do local?', opcoes: MOTIVOS_FORA } : { titulo: 'O que aconteceu?', opcoes: MOTIVOS_GPS };
  const bloqueado = ctx ? !ctx.hasActiveContract : false;

  return (
    <>
      <Tela refreshing={loading && Boolean(ctx)} onRefresh={reload}>
        {!online ? <Aviso tom="warn">Sem internet. Pode marcar: enviamos depois.</Aviso> : null}
        {bloqueado ? <Aviso tom="error">Seu cadastro ainda não está completo. Fale com seu empregador.</Aviso> : null}
        {exigePresenca && view.locations.length === 0 ? <Aviso tom="warn">Seu empregador ainda não liberou o local de trabalho.</Aviso> : null}

        <View style={{ gap: 2 }} accessibilityLiveRegion="polite">
          <Text peso="negrito" style={{ fontSize: tamanho.xl, color: cor.marca }}>
            {guia.titulo}
          </Text>
          {guia.detalhe ? <Text style={{ color: cor.texto2 }}>{guia.detalhe}</Text> : null}
        </View>

        {view.locations.length > 1 || (!exigePresenca && view.locations.length === 1) ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[...view.locations.map((l) => ({ id: l.id, name: l.name })), ...(exigePresenca ? [] : [{ id: '', name: 'Outro lugar' }])].map((l) => (
              <Pressable
                key={l.id || 'outro'}
                onPress={() => setLocationId(l.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: locationId === l.id }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, minHeight: 40, borderRadius: RAIO, borderWidth: 1.5, borderColor: locationId === l.id ? cor.acao : cor.borda, backgroundColor: locationId === l.id ? cor.acaoSuave : cor.card }}
              >
                <MapPin size={16} color={locationId === l.id ? cor.acao : cor.texto3} />
                <Text peso="semi" style={{ color: locationId === l.id ? cor.acao : cor.texto2 }}>
                  {l.name}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <GradePonto permitidos={view.allowedNext} hoje={ctx?.today ?? []} ajustes={ctx?.includedToday ?? []} tz={tz} ocupado={step === 'locating' ? type : null} desativado={step !== 'idle' || bloqueado} onEscolher={comecar} />
        <RegistrosDoDia hoje={ctx?.today ?? []} ajustes={ctx?.includedToday ?? []} tz={tz} trabalhado={hm(trabalhadoHoje(ctx?.today ?? [], now, ctx?.includedToday ?? []))} />

        {mensagem ? <Aviso tom={mensagem.tone}>{mensagem.text}</Aviso> : null}
        {ctx?.staleSession ? <Aviso tom="warn">Ficou uma jornada sem saída. Marque a entrada e peça o ajuste em Pedidos.</Aviso> : null}

        {avisos ? (
          <Pressable onPress={() => router.navigate('/pedidos')} accessibilityRole="button" style={{ borderWidth: 1, borderColor: cor.marcador, backgroundColor: cor.atencaoSuave, borderRadius: RAIO, padding: 14 }}>
            <Text peso="semi" style={{ color: cor.atencao }}>
              {avisos === 1 ? '1 item precisa da sua resposta' : `${avisos} itens precisam da sua resposta`} › Pedidos
            </Text>
          </Pressable>
        ) : null}

        {aguardando.length ? (
          <View style={{ borderWidth: 1, borderColor: cor.marcador, backgroundColor: cor.atencaoSuave, borderRadius: RAIO, padding: 14, gap: 6 }}>
            <Text peso="semi" style={{ color: cor.atencao }}>
              {aguardando.length === 1 ? '1 marcação esperando internet' : `${aguardando.length} marcações esperando internet`}:{' '}
              {aguardando.map((a) => `${PUNCH_TYPE_LABEL[a.input.type].toLowerCase()} ${hora(a.createdAt, tz)}`).join(', ')}
            </Text>
            {online ? (
              <Botao variante="secundario" onPress={() => void enviarPendentes()}>
                Enviar agora
              </Botao>
            ) : null}
          </View>
        ) : null}
        {recusadas.map((a) => (
          <View key={a.input.clientRequestId} style={{ borderWidth: 1, borderColor: cor.perigo, backgroundColor: cor.perigoSuave, borderRadius: RAIO, padding: 14, gap: 8 }}>
            <Text peso="semi" style={{ color: cor.perigo }}>
              {PUNCH_TYPE_LABEL[a.input.type]} de {hora(a.createdAt, tz)} não foi aceita
            </Text>
            <Text style={{ fontSize: tamanho.sm, color: cor.texto2 }}>{a.lastError}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Botao variante="marca" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/pedido', params: { caso: 'esqueci' } })}>
                Pedir ajuste
              </Botao>
              <Botao
                variante="secundario"
                style={{ flex: 1 }}
                onPress={async () => {
                  await offlineQueue.remove(a.input.clientRequestId);
                  await atualizarPendentes();
                }}
              >
                Descartar
              </Botao>
            </View>
          </View>
        ))}
      </Tela>

      <Janela
        aberta={step === 'confirm' || step === 'sending'}
        titulo={type ? PERGUNTA[type] : 'Confirmar'}
        onFechar={() => setStep('idle')}
        rodape={
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Botao variante="secundario" alto style={{ flex: 1 }} desativado={step === 'sending'} onPress={() => setStep('idle')}>
              Cancelar
            </Botao>
            <Botao alto style={{ flex: 1 }} ocupado={step === 'sending'} desativado={precisaMotivo && motivo.trim().length < 5} onPress={confirmar}>
              Sim, registrar
            </Botao>
          </View>
        }
      >
        <Text peso="negrito" style={{ textAlign: 'center', fontSize: 44, color: cor.marca, fontVariant: ['tabular-nums'] }}>
          {hora(now.toISOString(), tz)}
        </Text>
        {avaliacao ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            {avaliacao.status === 'inside' || avaliacao.status === 'no_geofence' ? <MapPin size={18} color={cor.acao} /> : <MapPinOff size={18} color={cor.atencao} />}
            <Text peso="semi" style={{ textAlign: 'center', color: avaliacao.status === 'inside' || avaliacao.status === 'no_geofence' ? cor.acao : cor.atencao }}>
              {textoDistancia(avaliacao, local?.name ?? null) ?? TEXTO_LOCAL[avaliacao.status]}
            </Text>
          </View>
        ) : null}
        {precisaMotivo ? (
          <>
            <MotivosRapidos titulo={motivos.titulo} opcoes={motivos.opcoes} valor={motivo} onChange={setMotivo} />
            <Text style={{ fontSize: tamanho.sm, color: cor.texto3 }}>Isso não é punição. Seu empregador só fica sabendo o motivo.</Text>
          </>
        ) : null}
      </Janela>

      <Janela
        aberta={resultado !== null}
        titulo="Pronto!"
        onFechar={() => setResultado(null)}
        rodape={
          <View style={{ gap: 8 }}>
            <Botao alto onPress={() => setResultado(null)}>
              Ok
            </Botao>
            <Botao
              variante="secundario"
              onPress={() => {
                const id = resultado?.punch.id;
                setResultado(null);
                if (id) router.push({ pathname: '/comprovante/[id]', params: { id } });
              }}
            >
              Ver comprovante
            </Botao>
          </View>
        }
      >
        {resultado ? (
          <View style={{ alignItems: 'center', gap: 8, paddingVertical: 8 }}>
            <View style={{ width: 64, height: 64, borderRadius: RAIO, backgroundColor: cor.acao, alignItems: 'center', justifyContent: 'center' }}>
              <Check size={36} color={cor.branco} />
            </View>
            <Text peso="negrito" style={{ fontSize: tamanho.xl, color: cor.marca, textAlign: 'center' }}>
              {FEITO[resultado.punch.type]} às {hora(resultado.punch.serverTime, tz)}
            </Text>
            <Text style={{ color: cor.texto2, textAlign: 'center' }}>{resultado.punch.alerts.length ? 'Seu empregador vai ver a sua explicação.' : 'O comprovante fica guardado no app.'}</Text>
          </View>
        ) : null}
      </Janela>

      <Janela
        aberta={step === 'locating'}
        titulo="Conferindo sua localização"
        onFechar={() => undefined}
        rodape={<Text style={{ textAlign: 'center', color: cor.texto3, fontSize: tamanho.sm }}>Pelo GPS do celular. Funciona sem Wi-Fi.</Text>}
      >
        <View style={{ alignItems: 'center', gap: 12, paddingVertical: 12 }}>
          <MapPin size={40} color={cor.marca} />
          <Text peso="semi" style={{ textAlign: 'center' }}>
            {precisao === null ? 'Procurando o sinal do GPS…' : `Precisão atual: ${precisao} m`}
          </Text>
          <Text style={{ textAlign: 'center', color: cor.texto3, fontSize: tamanho.sm }}>Leva só alguns segundos. Perto de uma janela o sinal fica melhor.</Text>
        </View>
      </Janela>

      <Janela
        aberta={step === 'blocked'}
        titulo={bloqueio?.titulo ?? 'Não foi possível marcar'}
        onFechar={() => setStep('idle')}
        rodape={
          <View style={{ gap: 8 }}>
            <Botao alto variante="marca" onPress={() => (bloqueio?.configurar ? void Linking.openSettings() : type && void comecar(type))}>
              {bloqueio?.configurar ? 'Abrir configurações' : 'Tentar de novo'}
            </Botao>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Botao variante="secundario" style={{ flex: 1 }} onPress={() => setStep('idle')}>
                Fechar
              </Botao>
              <Botao
                variante="secundario"
                style={{ flex: 1 }}
                onPress={() => {
                  setStep('idle');
                  router.push({ pathname: '/pedido', params: { caso: 'esqueci' } });
                }}
              >
                Pedir ajuste
              </Botao>
            </View>
          </View>
        }
      >
        <View style={{ alignItems: 'center', gap: 12, paddingVertical: 8 }}>
          <MapPinOff size={40} color={cor.atencao} />
          <Text style={{ textAlign: 'center' }}>{bloqueio?.texto}</Text>
          <Text style={{ textAlign: 'center', color: cor.texto3, fontSize: tamanho.sm }}>Se você está trabalhando e não conseguiu marcar, peça o ajuste ao empregador em Pedidos.</Text>
        </View>
      </Janela>
    </>
  );
}
