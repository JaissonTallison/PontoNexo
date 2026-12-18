import { addDays, isoWeekday, type TimesheetView } from '@pontonexo/shared';
import { router } from 'expo-router';
import { Check, ChevronLeft, ChevronRight, Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { EnviarEspelho } from '@/components/enviar-espelho';
import { Botao, Carregando, Erro, Janela, Tela, Text } from '@/components/ui';
import { periodos, type Periodo } from '@/lib/espelho';
import { dataBR, hm, hojeLocal, hora, mesAtual, mesVizinho, NOME_MARCACAO, nomeMes } from '@/lib/formato';
import { useResource } from '@/lib/hooks';
import { useMe } from '@/lib/sessao';
import { cor, RAIO, sombraCartao, tamanho } from '@/lib/tema';

type Dia = TimesheetView['days'][number];

const SEMANA = ['', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Folga, feriado ou dia antes do início do ponto, sem nenhuma marcação. */
const semTrabalho = (d: Dia) => (d.expected.kind === 'rest' || d.expected.kind === 'holiday' || d.expected.kind === 'no_schedule' || d.expected.kind === 'not_started') && !d.punches.length;

const diaMes = (iso: string) => Number(iso.slice(8, 10));

interface Semana {
  inicio: string;
  fim: string;
  dias: Dia[];
  segundos: number;
}

/** Agrupa os dias (já do mais recente para o mais antigo) em semanas de segunda a domingo. */
function porSemana(dias: Dia[]): Semana[] {
  const out: Semana[] = [];
  for (const d of dias) {
    const inicio = addDays(d.date, 1 - isoWeekday(d.date));
    let w = out.find((x) => x.inicio === inicio);
    if (!w) {
      w = { inicio, fim: addDays(inicio, 6), dias: [], segundos: 0 };
      out.push(w);
    }
    w.dias.push(d);
    w.segundos += d.workedSeconds;
  }
  return out;
}

function tituloSemana(w: Semana) {
  const [mi, mf] = [Number(w.inicio.slice(5, 7)) - 1, Number(w.fim.slice(5, 7)) - 1];
  return mi === mf ? `Semana de ${diaMes(w.inicio)} a ${diaMes(w.fim)} de ${MESES[mf]}` : `Semana de ${diaMes(w.inicio)} de ${MESES[mi]} a ${diaMes(w.fim)} de ${MESES[mf]}`;
}

function situacaoDia(d: Dia, hoje: string): { text: string; tone: 'ok' | 'warn' | 'muted' } {
  if (d.date === hoje && !d.punches.length) return { text: semTrabalho(d) ? 'Hoje · folga' : 'Hoje · sem marcação ainda', tone: 'muted' };
  if (d.issues.some((i) => i.code === 'in_progress') || (d.date === hoje && d.punches.length && !d.punches.some((p) => p.type === 'clock_out'))) return { text: 'Em andamento', tone: 'muted' };
  if (d.issues.some((i) => i.code === 'missing_clock_out')) return { text: 'Faltou a saída', tone: 'warn' };
  if (d.issues.some((i) => i.code === 'orphan_punch')) return { text: 'Marcação fora de ordem', tone: 'warn' };
  if (d.absent) return { text: 'Sem marcação', tone: 'warn' };
  if (d.justified) return { text: 'Falta abonada', tone: 'ok' };
  if (d.expected.kind === 'holiday') return { text: d.expected.holidayName ?? 'Feriado', tone: 'muted' };
  if (d.expected.kind === 'rest') return { text: 'Folga trabalhada', tone: 'muted' };
  return { text: 'Completo', tone: 'ok' };
}

const TOM = { ok: cor.acao, warn: cor.atencao, muted: cor.texto3 };

function Resumo({ t }: { t: TimesheetView }) {
  const extra = t.totals.overtimeSeconds + t.totals.restOrHolidaySeconds;
  const partes = [`previsto ${hm(t.totals.expectedSeconds)}`];
  if (extra) partes.push(`${hm(extra)} a mais`);
  if (t.totals.absences) partes.push(t.totals.absences === 1 ? '1 falta' : `${t.totals.absences} faltas`);
  return (
    <View style={{ backgroundColor: cor.marca, borderRadius: RAIO, paddingHorizontal: 16, paddingVertical: 14 }}>
      <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: tamanho.sm }}>Você trabalhou neste mês</Text>
      <Text peso="negrito" style={{ color: cor.branco, fontSize: tamanho.xxl, fontVariant: ['tabular-nums'] }}>
        {hm(t.totals.workedSeconds)}
      </Text>
      <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: tamanho.sm }}>{partes.join(' · ')}</Text>
    </View>
  );
}

/** Colunas da tabela da semana (mesmas larguras no cabeçalho, nas linhas e no rodapé). */
const COL = { dia: 68, horas: 64 } as const;

function rotuloLivre(d: Dia) {
  if (d.expected.kind === 'holiday') return d.expected.holidayName ?? 'Feriado';
  if (d.expected.kind === 'not_started') return 'Antes do início do ponto';
  if (d.expected.kind === 'no_schedule') return 'Sem escala';
  return 'Folga';
}

function CabecalhoTabela() {
  const est = { fontSize: tamanho.xs, color: cor.texto2, textTransform: 'uppercase', letterSpacing: 0.5 } as const;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 36, paddingHorizontal: 12, backgroundColor: cor.marcaSuave, borderBottomWidth: 1, borderBottomColor: cor.borda }}>
      <Text peso="semi" style={[est, { width: COL.dia }]}>
        Dia
      </Text>
      <Text peso="semi" style={[est, { flex: 1, textAlign: 'center' }]}>
        Entrada
      </Text>
      <Text peso="semi" style={[est, { flex: 1, textAlign: 'center' }]}>
        Saída
      </Text>
      <Text peso="semi" style={[est, { width: COL.horas, textAlign: 'right' }]}>
        Horas
      </Text>
    </View>
  );
}

/** Uma linha da tabela: dia, entrada, saída e horas; a situação aparece embaixo só quando pede atenção. */
function LinhaDia({ d, tz, hoje, indice, onAbrir }: { d: Dia; tz: string; hoje: string; indice: number; onAbrir: () => void }) {
  const livre = semTrabalho(d);
  const st = situacaoDia(d, hoje);
  const entrada = d.punches.find((p) => p.type === 'clock_in');
  const saida = d.punches.filter((p) => p.type === 'clock_out').at(-1);
  const ehHoje = d.date === hoje;
  const fundo = indice % 2 ? cor.fundo : cor.card;
  const dia = (
    <View style={{ width: COL.dia, flexDirection: 'row', alignItems: 'baseline', gap: 5 }}>
      <Text peso="semi" style={{ fontSize: tamanho.xs, color: cor.texto3, width: 26 }}>
        {SEMANA[isoWeekday(d.date)]}
      </Text>
      <Text peso="negrito" style={{ fontSize: tamanho.md, color: ehHoje ? cor.acao : livre ? cor.texto3 : cor.marca, fontVariant: ['tabular-nums'] }}>
        {diaMes(d.date)}
      </Text>
    </View>
  );
  const linha = { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: indice ? 1 : 0, borderTopColor: cor.borda } as const;

  if (livre && !ehHoje) {
    return (
      <View style={[linha, { backgroundColor: fundo }]} accessibilityLabel={`${SEMANA[isoWeekday(d.date)]} ${diaMes(d.date)}: ${rotuloLivre(d)}`}>
        {dia}
        <Text style={{ flex: 1, textAlign: 'center', color: cor.texto3, fontSize: tamanho.sm }} numberOfLines={1}>
          {rotuloLivre(d)}
        </Text>
        <Text style={{ width: COL.horas, textAlign: 'right', color: cor.texto3 }}>—</Text>
      </View>
    );
  }

  const horario = (p: Dia['punches'][number] | undefined) => (
    <Text peso={p ? 'semi' : 'regular'} style={{ flex: 1, textAlign: 'center', fontVariant: ['tabular-nums'], color: p ? cor.texto : cor.texto3 }}>
      {p ? hora(p.at, tz) : '—'}
    </Text>
  );
  const mostrarSituacao = st.tone !== 'ok' || !d.workedSeconds;
  return (
    <Pressable
      onPress={onAbrir}
      accessibilityRole="button"
      accessibilityLabel={`${SEMANA[isoWeekday(d.date)]} ${diaMes(d.date)}: ${entrada ? `entrada ${hora(entrada.at, tz)}` : 'sem entrada'}${saida ? `, saída ${hora(saida.at, tz)}` : ''}. ${d.workedSeconds ? hm(d.workedSeconds) : ''} ${st.text}. Abrir detalhes`}
      style={({ pressed }) => [linha, { backgroundColor: pressed ? cor.realce : fundo }]}
    >
      {dia}
      <View style={{ flex: 2 }}>
        <View style={{ flexDirection: 'row' }}>
          {horario(entrada)}
          {horario(saida)}
        </View>
        {mostrarSituacao ? (
          <Text peso="semi" style={{ fontSize: tamanho.xs, color: TOM[st.tone], textAlign: 'center', marginTop: 2 }}>
            {st.text}
          </Text>
        ) : null}
      </View>
      <View style={{ width: COL.horas, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4 }}>
        <Text peso="negrito" style={{ fontVariant: ['tabular-nums'], color: d.workedSeconds ? cor.texto : cor.texto3 }}>
          {d.workedSeconds ? hm(d.workedSeconds) : '—'}
        </Text>
        {st.tone === 'ok' && d.workedSeconds ? <Check size={15} color={cor.acao} /> : null}
      </View>
    </Pressable>
  );
}

/** Uma semana em tabela: cabeçalho de colunas, um dia por linha (folgas em cinza) e o total no rodapé. */
function TabelaSemana({ w, tz, hoje, onAbrir }: { w: Semana; tz: string; hoje: string; onAbrir: (d: Dia) => void }) {
  return (
    <View style={{ gap: 6, marginTop: 8 }}>
      <Text peso="semi" accessibilityRole="header" style={{ fontSize: tamanho.sm, color: cor.texto2, paddingHorizontal: 2 }}>
        {tituloSemana(w)}
      </Text>
      <View style={{ backgroundColor: cor.card, borderRadius: RAIO, borderWidth: 1, borderColor: cor.borda, overflow: 'hidden', ...sombraCartao }}>
        <CabecalhoTabela />
        {w.dias.map((d, i) => (
          <LinhaDia key={d.date} d={d} tz={tz} hoje={hoje} indice={i} onAbrir={() => onAbrir(d)} />
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 12, borderTopWidth: 1, borderTopColor: cor.bordaForte, backgroundColor: cor.card }}>
          <Text peso="semi" style={{ flex: 1, color: cor.texto2 }}>
            Total da semana
          </Text>
          <Text peso="negrito" style={{ color: cor.marca, fontVariant: ['tabular-nums'] }}>
            {hm(w.segundos)}
          </Text>
        </View>
      </View>
    </View>
  );
}

/** Detalhes do dia, numa folha que sobe de baixo. */
function DetalheDia({ d, tz, hoje, onFechar, onEnviar }: { d: Dia | null; tz: string; hoje: string; onFechar: () => void; onEnviar: (d: Dia) => void }) {
  const st = d ? situacaoDia(d, hoje) : null;
  return (
    <Janela
      aberta={d !== null}
      titulo={d ? `${SEMANA[isoWeekday(d.date)]}, ${dataBR(d.date)}` : ''}
      onFechar={onFechar}
      rodape={
        <View style={{ gap: 8 }}>
          {d && st?.tone === 'warn' ? (
            <Botao
              variante="marca"
              alto
              onPress={() => {
                onFechar();
                router.push({ pathname: '/pedido', params: { dia: d.date } });
              }}
            >
              Pedir ajuste deste dia
            </Botao>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Botao variante="secundario" style={{ flex: 1 }} icone={<Share2 size={18} color={cor.marca} />} onPress={() => d && onEnviar(d)}>
              Enviar este dia
            </Botao>
            <Botao variante="secundario" style={{ flex: 1 }} onPress={onFechar}>
              Fechar
            </Botao>
          </View>
        </View>
      }
    >
      {d && st ? (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text peso="semi" style={{ color: TOM[st.tone] }}>
              {st.text}
            </Text>
            <Text peso="negrito" style={{ fontSize: tamanho.xl, color: cor.marca, fontVariant: ['tabular-nums'] }}>
              {hm(d.workedSeconds)}
            </Text>
          </View>
          <View style={{ borderWidth: 1, borderColor: cor.borda, borderRadius: RAIO, overflow: 'hidden' }}>
            {d.punches.map((p, i) => (
              <Pressable
                key={p.ref}
                disabled={p.source !== 'original'}
                onPress={() => {
                  onFechar();
                  router.push({ pathname: '/comprovante/[id]', params: { id: p.ref } });
                }}
                accessibilityRole="button"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: cor.borda, backgroundColor: pressed ? cor.realce : cor.card })}
              >
                <Text style={{ flex: 1, color: cor.texto2 }}>{NOME_MARCACAO[p.type]}</Text>
                <Text peso="negrito" style={{ fontSize: tamanho.md, fontVariant: ['tabular-nums'], marginRight: 8 }}>
                  {hora(p.at, tz)}
                </Text>
                {p.source === 'original' ? <ChevronRight size={18} color={cor.texto3} /> : <Text style={{ fontSize: tamanho.xs, color: cor.texto3 }}>ajuste</Text>}
              </Pressable>
            ))}
            {!d.punches.length ? <Text style={{ color: cor.texto3, padding: 14 }}>Nenhuma marcação neste dia.</Text> : null}
          </View>
          {d.disregarded.length ? (
            <Text style={{ fontSize: tamanho.sm, color: cor.texto3 }}>
              Corrigidas: {d.disregarded.map((x) => `${NOME_MARCACAO[x.type].toLowerCase()} ${hora(x.at, tz)}`).join(', ')}
            </Text>
          ) : null}
          <Text style={{ fontSize: tamanho.sm, color: cor.texto3 }}>
            Combinado: {d.expected.kind === 'workday' ? `${d.expected.start} às ${d.expected.end}` : d.expected.kind === 'holiday' ? (d.expected.holidayName ?? 'feriado') : 'folga'}
            {d.breakSeconds ? ` · pausas ${hm(d.breakSeconds)}` : ''}
          </Text>
          {d.punches.some((p) => p.source === 'original') ? <Text style={{ fontSize: tamanho.sm, color: cor.texto3 }}>Toque num horário para ver o comprovante.</Text> : null}
        </>
      ) : null}
    </Janela>
  );
}

/** Registros do mês: total trabalhado e os dias agrupados por semana, do mais recente para o mais antigo. */
export default function Registros() {
  const me = useMe();
  const tz = me.timezone;
  const max = mesAtual(tz);
  const [mes, setMes] = useState(max);
  const [aberto, setAberto] = useState<Dia | null>(null);
  const [enviar, setEnviar] = useState<Periodo[] | null>(null);
  const { data, error, loading, reload } = useResource<TimesheetView>(`/me/timesheet?month=${mes}`);
  const hoje = hojeLocal(tz);
  const semanas = porSemana((data?.days ?? []).filter((d) => d.date <= hoje).reverse());

  return (
    <>
      <Tela gap={12} refreshing={loading && Boolean(data)} onRefresh={reload}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable onPress={() => setMes(mesVizinho(mes, -1))} accessibilityRole="button" accessibilityLabel="Mês anterior" hitSlop={8} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <ChevronLeft size={26} color={cor.marca} />
          </Pressable>
          <Text peso="negrito" style={{ color: cor.marca, fontSize: tamanho.lg }}>
            {nomeMes(mes)}
          </Text>
          <Pressable onPress={() => setMes(mesVizinho(mes, 1))} disabled={mes >= max} accessibilityRole="button" accessibilityLabel="Próximo mês" hitSlop={8} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: mes >= max ? 0.3 : 1 }}>
            <ChevronRight size={26} color={cor.marca} />
          </Pressable>
        </View>

        {loading && !data ? (
          <Carregando />
        ) : error ? (
          <Erro mensagem={error.message} onTentar={reload} />
        ) : data ? (
          <>
            <Resumo t={data} />
            <Botao variante="secundario" icone={<Share2 size={18} color={cor.marca} />} onPress={() => setEnviar(periodos(tz, mes))}>
              Guardar ou enviar (PDF)
            </Botao>
            {data.closing?.status === 'closed' ? <Text style={{ fontSize: tamanho.sm, color: cor.texto2 }}>Mês fechado pelo empregador.</Text> : null}
            {!semanas.length ? <Text style={{ color: cor.texto3 }}>Nada registrado neste mês.</Text> : null}
            {semanas.map((w) => (
              <TabelaSemana key={w.inicio} w={w} tz={tz} hoje={hoje} onAbrir={setAberto} />
            ))}
          </>
        ) : null}
      </Tela>
      <DetalheDia
        d={aberto}
        tz={tz}
        hoje={hoje}
        onFechar={() => setAberto(null)}
        onEnviar={(d) => {
          setAberto(null);
          setEnviar([{ from: d.date, to: d.date, rotulo: `${SEMANA[isoWeekday(d.date)]}, ${dataBR(d.date)}` }]);
        }}
      />
      <EnviarEspelho key={enviar?.map((p) => p.from + p.to).join() ?? 'nenhum'} aberta={enviar !== null} opcoes={enviar ?? []} nome={me.user.name} onFechar={() => setEnviar(null)} />
    </>
  );
}
