import { CORRECTION_STATUS_LABEL, PUNCH_TYPE_LABEL, type ClosingView, type CorrectionView, type Page } from '@pontonexo/shared';
import { router } from 'expo-router';
import { Check, ClipboardCheck, Plus, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Aviso, Botao, Campo, Cartao, Carregando, Erro, Janela, Tela, Text } from '@/components/ui';
import { api, ApiError, errorMessage } from '@/lib/api';
import { dataBR, dataHora, nomeMes } from '@/lib/formato';
import { useResource } from '@/lib/hooks';
import { usePonto } from '@/lib/ponto';
import { useMe } from '@/lib/sessao';
import { cor, RAIO, tamanho } from '@/lib/tema';

function descrever(c: CorrectionView, tz: string) {
  const alvo = c.targetPunch ? `${PUNCH_TYPE_LABEL[c.targetPunch.type]} de ${dataHora(c.targetPunch.serverTime, tz)}` : '';
  switch (c.kind) {
    case 'include_punch':
      return `Incluir ${c.proposedType ? PUNCH_TYPE_LABEL[c.proposedType].toLowerCase() : 'marcação'} em ${dataHora(c.proposedTime, tz)}`;
    case 'disregard_punch':
      return `Desconsiderar ${alvo}`;
    case 'replace_time':
      return `Ajustar ${alvo} para ${dataHora(c.proposedTime, tz)}`;
    case 'justify_absence':
      return `Abonar ausência de ${c.absenceDate ? dataBR(c.absenceDate) : ''}`;
  }
}

function situacao(c: CorrectionView): { text: string; color: string } {
  if (c.status === 'pending') return c.initiatedBy === 'employer' ? { text: 'Precisa da sua resposta', color: cor.atencao } : { text: 'Em análise', color: cor.atencao };
  if (c.status === 'approved') return { text: CORRECTION_STATUS_LABEL.approved, color: cor.acao };
  if (c.status === 'rejected') return { text: CORRECTION_STATUS_LABEL.rejected, color: cor.perigo };
  return { text: CORRECTION_STATUS_LABEL[c.status], color: cor.texto3 };
}

function Ciencia({ c, tz, onDone }: { c: ClosingView; tz: string; onDone: () => void }) {
  const [nota, setNota] = useState('');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const enviar = async (agree: boolean) => {
    setBusy(true);
    try {
      await api.post(`/me/closings/${c.id}/acknowledge`, { agree, note: nota || null });
      onDone();
    } catch (e) {
      setErro(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ paddingVertical: 12, gap: 6, borderTopWidth: 1, borderTopColor: cor.borda }}>
      <Text peso="semi">{nomeMes(c.month)}</Text>
      <Text style={{ fontSize: tamanho.sm, color: cor.texto3 }}>
        Fechado por {c.closedByName} em {dataHora(c.closedAt, tz)}
      </Text>
      {c.acknowledgedAt ? (
        <Text style={{ fontSize: tamanho.sm }}>
          <Text peso="semi" style={{ color: cor.acao, fontSize: tamanho.sm }}>
            Ciência registrada
          </Text>{' '}
          <Text style={{ color: cor.texto3, fontSize: tamanho.sm }}>{c.acknowledgementNote}</Text>
        </Text>
      ) : c.status === 'closed' ? (
        <View style={{ gap: 8 }}>
          <Campo rotulo="Observação (opcional)" value={nota} onChangeText={setNota} multiline dica="Se discordar, explique o que está errado." style={{ minHeight: 72, textAlignVertical: 'top' }} />
          {erro ? <Aviso tom="error">{erro}</Aviso> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Botao style={{ flex: 1 }} ocupado={busy} onPress={() => void enviar(true)}>
              Estou de acordo
            </Botao>
            <Botao style={{ flex: 1 }} variante="perigo" ocupado={busy} desativado={nota.trim().length < 5} onPress={() => void enviar(false)}>
              Discordo
            </Botao>
          </View>
        </View>
      ) : (
        <Text style={{ fontSize: tamanho.sm, color: cor.texto3 }}>Reaberto: {c.reopenReason}</Text>
      )}
    </View>
  );
}

/** Pedidos de ajuste (meus e do empregador) e ciência dos meses fechados. */
export default function Pedidos() {
  const me = useMe();
  const tz = me.timezone;
  const ponto = usePonto();
  const [verMeses, setVerMeses] = useState(false);
  const [aberto, setAberto] = useState<string | null>(null);
  const [tamanhoPagina, setTamanhoPagina] = useState(20);
  const lista = useResource<Page<CorrectionView>>(`/me/corrections?status=all&pageSize=${tamanhoPagina}&page=1`);
  const fechamentos = useResource<ClosingView[]>('/me/closings');
  const [decidindo, setDecidindo] = useState<CorrectionView | null>(null);
  const [comentario, setComentario] = useState('');
  const [ocupado, setOcupado] = useState<'approve' | 'reject' | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<string | null>(null);

  // abrir a lista conta como "vi as respostas" (some do sino)
  const { reload: recarregarPonto } = ponto;
  useEffect(() => {
    if (lista.data) void api.post('/me/corrections/seen').then(recarregarPonto).catch(() => undefined);
  }, [lista.data, recarregarPonto]);

  const aguardando = lista.data?.items.filter((c) => c.canDecide) ?? [];
  const ciencias = fechamentos.data?.filter((c) => c.status === 'closed' && !c.acknowledgedAt) ?? [];
  const historico = lista.data?.items.filter((c) => !c.canDecide) ?? [];

  async function decidir(decision: 'approve' | 'reject') {
    if (!decidindo) return;
    setOcupado(decision);
    setErro(null);
    try {
      // concordar não exige texto: a API pede um motivo, então vai uma frase padrão
      await api.post(`/corrections/${decidindo.id}/decide`, { decision, reason: comentario.trim() || (decision === 'approve' ? 'Concordo com o ajuste.' : comentario) });
      setDecidindo(null);
      setComentario('');
      setFeito('Resposta registrada.');
      lista.reload();
    } catch (e) {
      setErro(e instanceof ApiError ? (e.fields.reason ?? e.message) : 'Não foi possível registrar a resposta.');
    } finally {
      setOcupado(null);
    }
  }

  const recarregar = () => {
    lista.reload();
    fechamentos.reload();
  };

  return (
    <>
      <Tela refreshing={lista.loading && Boolean(lista.data)} onRefresh={recarregar}>
        <Pressable
          onPress={() => router.push('/pedido')}
          accessibilityRole="button"
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: cor.marca, borderRadius: RAIO, padding: 16, opacity: pressed ? 0.88 : 1, borderBottomWidth: 4, borderBottomColor: 'rgba(0,0,0,0.25)' })}
        >
          <Plus size={30} color={cor.marcador} />
          <View style={{ flex: 1 }}>
            <Text peso="negrito" style={{ color: cor.branco, fontSize: tamanho.lg }}>
              Pedir ajuste
            </Text>
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: tamanho.sm }}>Esqueceu de marcar, marcou errado ou faltou?</Text>
          </View>
        </Pressable>
        {feito ? <Aviso tom="ok">{feito}</Aviso> : null}

        {aguardando.length || ciencias.length ? (
          <View style={{ gap: 8 }}>
            <Text peso="negrito" accessibilityRole="header" style={{ fontSize: tamanho.md, color: cor.atencao }}>
              Precisa da sua resposta
            </Text>
            {aguardando.map((c) => (
              <View key={c.id} style={{ backgroundColor: cor.card, borderRadius: RAIO, borderWidth: 1, borderColor: cor.marcador, padding: 14, gap: 8 }}>
                <Text peso="semi">{descrever(c, tz)}</Text>
                <Text style={{ fontSize: tamanho.sm, color: cor.texto2 }}>Seu empregador pediu: {c.reason}</Text>
                <Botao variante="marca" icone={<ClipboardCheck size={18} color={cor.branco} />} onPress={() => setDecidindo(c)}>
                  Responder
                </Botao>
              </View>
            ))}
            {ciencias.map((c) => (
              <View key={c.id} style={{ backgroundColor: cor.card, borderRadius: RAIO, borderWidth: 1, borderColor: cor.marcador, paddingHorizontal: 14 }}>
                <Text peso="semi" style={{ paddingTop: 12 }}>
                  Confira o mês fechado
                </Text>
                <Ciencia c={c} tz={tz} onDone={fechamentos.reload} />
              </View>
            ))}
          </View>
        ) : null}

        <View style={{ gap: 8 }}>
          <Text peso="negrito" accessibilityRole="header" style={{ fontSize: tamanho.md, color: cor.marca }}>
            Meus pedidos
          </Text>
          {lista.loading && !lista.data ? (
            <Carregando />
          ) : lista.error ? (
            <Erro mensagem={lista.error.message} onTentar={lista.reload} />
          ) : historico.length ? (
            <View style={{ backgroundColor: cor.card, borderRadius: RAIO, borderWidth: 1, borderColor: cor.borda, overflow: 'hidden' }}>
              {historico.map((c, i) => {
                const st = situacao(c);
                const on = aberto === c.id;
                return (
                  <Pressable key={c.id} onPress={() => setAberto(on ? null : c.id)} accessibilityRole="button" accessibilityState={{ expanded: on }} style={({ pressed }) => ({ paddingHorizontal: 14, paddingVertical: 12, gap: 4, borderTopWidth: i ? 1 : 0, borderTopColor: cor.borda, backgroundColor: pressed ? cor.realce : cor.card })}>
                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                      <Text peso="semi" style={{ flex: 1 }}>
                        {descrever(c, tz)}
                      </Text>
                      <Text peso="semi" style={{ fontSize: tamanho.sm, color: st.color }}>
                        {st.text}
                      </Text>
                    </View>
                    {on ? (
                      <View style={{ gap: 2, paddingTop: 4 }}>
                        <Text style={{ fontSize: tamanho.sm, color: cor.texto3 }}>
                          {c.initiatedBy === 'employee' ? 'Você pediu' : 'Seu empregador pediu'} em {dataHora(c.requestedAt, tz)}
                        </Text>
                        <Text style={{ fontSize: tamanho.sm, color: cor.texto2 }}>Motivo: {c.reason}</Text>
                        {c.decisionReason ? <Text style={{ fontSize: tamanho.sm, color: cor.texto2 }}>Resposta: {c.decisionReason}</Text> : null}
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
              {lista.data && lista.data.total > lista.data.items.length ? (
                <Botao variante="fantasma" onPress={() => setTamanhoPagina(tamanhoPagina + 20)}>
                  Ver mais
                </Botao>
              ) : null}
            </View>
          ) : (
            <Text style={{ color: cor.texto3 }}>Nenhum pedido ainda.</Text>
          )}
        </View>

        <Pressable onPress={() => setVerMeses(!verMeses)} accessibilityRole="button" accessibilityState={{ expanded: verMeses }} hitSlop={8} style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
          <Text peso="semi" style={{ color: cor.acao }}>
            {verMeses ? 'Esconder meses fechados' : 'Ver meses fechados'}
          </Text>
        </Pressable>
        {verMeses ? (
          <Cartao style={{ paddingVertical: 4 }}>
            {fechamentos.loading && !fechamentos.data ? (
              <Carregando />
            ) : fechamentos.data?.length ? (
              fechamentos.data.map((c) => <Ciencia key={c.id} c={c} tz={tz} onDone={fechamentos.reload} />)
            ) : (
              <Text style={{ color: cor.texto3, paddingVertical: 12 }}>Nenhum mês fechado ainda.</Text>
            )}
          </Cartao>
        ) : null}
      </Tela>

      <Janela
        aberta={Boolean(decidindo)}
        titulo="Seu empregador pediu um ajuste"
        onFechar={() => setDecidindo(null)}
        rodape={
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Botao variante="perigo" alto style={{ flex: 1 }} icone={<X size={18} color={cor.branco} />} ocupado={ocupado === 'reject'} desativado={Boolean(ocupado) || comentario.trim().length < 5} onPress={() => void decidir('reject')}>
              Não concordo
            </Botao>
            <Botao alto style={{ flex: 1 }} icone={<Check size={18} color={cor.branco} />} ocupado={ocupado === 'approve'} desativado={Boolean(ocupado)} onPress={() => void decidir('approve')}>
              Concordo
            </Botao>
          </View>
        }
      >
        {decidindo ? (
          <>
            <Text peso="semi">{descrever(decidindo, tz)}</Text>
            <Text style={{ color: cor.texto2 }}>Explicação do empregador: {decidindo.reason}</Text>
            <Text style={{ fontSize: tamanho.sm, color: cor.texto3 }}>Se não concordar, escreva o motivo. O registro original continua guardado.</Text>
            <Campo rotulo="Seu comentário" value={comentario} onChangeText={setComentario} multiline style={{ minHeight: 72, textAlignVertical: 'top' }} />
            {erro ? <Aviso tom="error">{erro}</Aviso> : null}
          </>
        ) : null}
      </Janela>
    </>
  );
}
