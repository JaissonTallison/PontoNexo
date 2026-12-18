import type { PunchInclusionView, PunchType, PunchView } from '@pontonexo/shared';
import { router } from 'expo-router';
import { Check, ChevronRight, Coffee, LogIn, LogOut, RotateCcw, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { hora, NOME_MARCACAO } from '@/lib/formato';
import { cor, RAIO, tamanho } from '@/lib/tema';
import { Text, useMedidas } from './ui';

interface Bloco {
  type: PunchType;
  n: number;
  icon: LucideIcon;
  fundo: string;
}

export const BLOCOS: Bloco[] = [
  { type: 'clock_in', n: 1, icon: LogIn, fundo: cor.blocoEntrada },
  { type: 'break_start', n: 2, icon: Coffee, fundo: cor.blocoPausa },
  { type: 'break_end', n: 3, icon: RotateCcw, fundo: cor.blocoRetorno },
  { type: 'clock_out', n: 4, icon: LogOut, fundo: cor.blocoSaida },
];

/**
 * Os 4 passos do dia. Só o passo da vez fica colorido ("Toque aqui"); o que já foi feito fica
 * esmaecido com o horário (toque abre o comprovante) e o que ainda não pode ser feito fica cinza.
 */
export function GradePonto({ permitidos, hoje, ajustes = [], tz, ocupado, desativado, onEscolher }: { permitidos: PunchType[]; hoje: PunchView[]; ajustes?: PunchInclusionView[]; tz: string; ocupado: PunchType | null; desativado: boolean; onEscolher: (t: PunchType) => void }) {
  const validas = hoje.filter((p) => !p.disregarded);
  const m = useMedidas();
  // celular baixo (Galaxy A com barra de 3 botões) cabe os 4 blocos sem rolar; tela grande ganha blocos mais altos
  const alturaBloco = m.baixa ? 108 : m.altura >= 850 ? 140 : 124;
  const espaco = m.estreita ? 8 : 12;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco }}>
      {BLOCOS.map(({ type, n, icon: Icon, fundo }) => {
        const ultima = validas.filter((p) => p.type === type).at(-1);
        const ajuste = ajustes.filter((a) => a.type === type).at(-1);
        /** horário do passo: o mais recente entre a marcação e a inclusão aprovada */
        const quando = [ultima?.serverTime, ajuste?.time].filter((t): t is string => Boolean(t)).sort().at(-1);
        const vez = permitidos.includes(type) && !desativado;
        const feito = !vez && Boolean(quando);
        const estado = vez ? 'vez' : feito ? 'feito' : 'espera';
        const bg = estado === 'espera' ? cor.realce : fundo;
        const fg = estado === 'espera' ? cor.texto3 : cor.branco;
        const rotulo = `${n}, ${NOME_MARCACAO[type]}: ${vez ? 'toque para registrar' : feito ? `registrado às ${hora(quando, tz)}` : 'ainda não'}`;
        return (
          <Pressable
            key={type}
            disabled={estado === 'espera'}
            onPress={() => (vez ? onEscolher(type) : ultima && router.push({ pathname: '/comprovante/[id]', params: { id: ultima.id } }))}
            accessibilityRole="button"
            accessibilityLabel={rotulo}
            style={({ pressed }) => ({
              flexBasis: '40%',
              flexGrow: 1,
              minHeight: alturaBloco,
              borderRadius: RAIO,
              padding: m.estreita ? 10 : 14,
              justifyContent: 'space-between',
              backgroundColor: bg,
              opacity: estado === 'feito' ? (pressed ? 0.35 : 0.45) : pressed ? 0.85 : 1,
              borderBottomWidth: vez ? 4 : 0,
              borderBottomColor: 'rgba(0,0,0,0.22)',
            })}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Text peso="negrito" maxFontSizeMultiplier={1.1} style={{ color: fg, fontSize: m.estreita ? 26 : 30, lineHeight: m.estreita ? 30 : 34 }}>
                {n}
              </Text>
              {feito ? <Check size={26} color={fg} /> : <Icon size={26} color={fg} />}
            </View>
            <View>
              <Text peso="negrito" numberOfLines={1} adjustsFontSizeToFit style={{ color: fg, fontSize: m.estreita ? tamanho.md : tamanho.lg }}>
                {NOME_MARCACAO[type]}
              </Text>
              <Text peso={vez ? 'semi' : 'regular'} style={{ color: fg, fontSize: tamanho.sm, fontVariant: ['tabular-nums'] }}>
                {ocupado === type ? 'Conferindo…' : vez ? 'Toque aqui' : feito ? `às ${hora(quando, tz)}` : ' '}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Onde foi feita a marcação, em poucas palavras. */
function ondeFoi(p: PunchView): { texto: string; tom: string } {
  const local = p.locationName ?? 'Outro local';
  if (p.geoStatus === 'inside') return { texto: p.distanceM !== null ? `${local} · ${p.distanceM} m` : local, tom: cor.acao };
  if (p.geoStatus === 'no_geofence') return { texto: local, tom: cor.texto3 };
  if (p.geoStatus === 'outside') return { texto: `Fora da área${p.distanceM !== null ? ` · ${p.distanceM} m` : ''}`, tom: cor.atencao };
  return { texto: 'Sem localização', tom: cor.atencao };
}

/** Tempo trabalhado hoje (sem as pausas), contando até agora se a jornada está aberta. */
export function trabalhadoHoje(hoje: PunchView[], agora: Date, ajustes: PunchInclusionView[] = []): number {
  let inicio: number | null = null;
  let total = 0;
  const eventos = [...hoje.filter((x) => !x.disregarded).map((p) => ({ type: p.type, time: p.serverTime })), ...ajustes].sort((a, b) => a.time.localeCompare(b.time));
  for (const p of eventos) {
    const t = new Date(p.time).getTime();
    if (p.type === 'clock_in' || p.type === 'break_end') inicio = t;
    else if (inicio !== null) {
      total += t - inicio;
      inicio = null;
    }
  }
  if (inicio !== null) total += Math.max(0, agora.getTime() - inicio);
  return Math.floor(total / 1000);
}

const ICONE: Record<PunchType, { icon: LucideIcon; color: string }> = {
  clock_in: { icon: LogIn, color: cor.blocoEntrada },
  break_start: { icon: Coffee, color: cor.blocoPausa },
  break_end: { icon: RotateCcw, color: cor.blocoRetorno },
  clock_out: { icon: LogOut, color: cor.blocoSaida },
};

/**
 * Registros de hoje em formato de extrato: tipo, horário com segundos, local e distância, NSR.
 * Cada linha abre o comprovante.
 */
export function RegistrosDoDia({ hoje, ajustes = [], tz, trabalhado }: { hoje: PunchView[]; ajustes?: PunchInclusionView[]; tz: string; trabalhado: string }) {
  return (
    <View style={{ backgroundColor: cor.card, borderRadius: RAIO, borderWidth: 1, borderColor: cor.borda, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, backgroundColor: cor.fundo, borderBottomWidth: 1, borderBottomColor: cor.borda }}>
        <Text peso="semi" accessibilityRole="header" style={{ fontSize: tamanho.xs, color: cor.texto3, textTransform: 'uppercase', letterSpacing: 0.6 }}>
          Registros de hoje
        </Text>
        <Text style={{ fontSize: tamanho.sm, color: cor.texto2 }}>
          Trabalhado{' '}
          <Text peso="negrito" style={{ fontSize: tamanho.sm, color: cor.marca, fontVariant: ['tabular-nums'] }}>
            {trabalhado}
          </Text>
        </Text>
      </View>
      {ajustes.map((a, i) => {
        const { icon: Icon, color } = ICONE[a.type];
        return (
          <View
            key={a.id}
            accessibilityLabel={`${NOME_MARCACAO[a.type]} às ${hora(a.time, tz)}, incluída por ajuste aprovado`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: cor.borda }}
          >
            <Icon size={20} color={color} />
            <View style={{ flex: 1 }}>
              <Text peso="semi">{NOME_MARCACAO[a.type]}</Text>
              <Text numberOfLines={1} style={{ fontSize: tamanho.xs, color: cor.acao }}>
                Incluída por ajuste aprovado
              </Text>
            </View>
            <Text peso="negrito" style={{ fontSize: tamanho.md, color: cor.marca, fontVariant: ['tabular-nums'] }}>
              {hora(a.time, tz, true)}
            </Text>
            <View style={{ width: 18 }} />
          </View>
        );
      })}
      {hoje.length ? (
        hoje.map((p, i) => {
          const { icon: Icon, color } = ICONE[p.type];
          const onde = ondeFoi(p);
          return (
            <Pressable
              key={p.id}
              onPress={() => router.push({ pathname: '/comprovante/[id]', params: { id: p.id } })}
              accessibilityRole="button"
              accessibilityLabel={`${NOME_MARCACAO[p.type]} às ${hora(p.serverTime, tz)}, ${onde.texto}, registro ${p.nsr}. Abrir comprovante`}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: i || ajustes.length ? 1 : 0, borderTopColor: cor.borda, backgroundColor: pressed ? cor.realce : cor.card, opacity: p.disregarded ? 0.55 : 1 })}
            >
              <Icon size={20} color={p.disregarded ? cor.texto3 : color} />
              <View style={{ flex: 1 }}>
                <Text peso="semi" style={{ textDecorationLine: p.disregarded ? 'line-through' : 'none' }}>
                  {NOME_MARCACAO[p.type]}
                </Text>
                <Text numberOfLines={1} style={{ fontSize: tamanho.xs, color: cor.texto3 }}>
                  <Text style={{ fontSize: tamanho.xs, color: onde.tom }}>{onde.texto}</Text>
                  {` · NSR ${String(p.nsr).padStart(6, '0')}`}
                  {p.origin === 'offline_sync' ? ' · enviado depois' : ''}
                  {p.disregarded ? ' · corrigida' : ''}
                </Text>
              </View>
              <Text peso="negrito" style={{ fontSize: tamanho.md, color: cor.marca, fontVariant: ['tabular-nums'] }}>
                {hora(p.serverTime, tz, true)}
              </Text>
              <ChevronRight size={18} color={cor.bordaForte} />
            </Pressable>
          );
        })
      ) : ajustes.length ? null : (
        <Text style={{ color: cor.texto3, padding: 14 }}>Nenhum registro hoje. Cada marcação aparece aqui, com o comprovante.</Text>
      )}
    </View>
  );
}
