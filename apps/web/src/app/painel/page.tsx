'use client';
import { GEO_STATUS_LABEL, PUNCH_TYPE_LABEL, type DashboardTodayRow, type DashboardView, type SetupStatus } from '@pontonexo/shared';
import { AlarmClock, AlertTriangle, BriefcaseBusiness, CalendarCheck, Coffee, Fingerprint, Check, ChevronRight, ListChecks, ShieldCheck, UserCheck, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useSession } from '@/components/session';
import { SECAO } from '@/components/secoes';
import { Empty, ErrorState, Loading, PageHeader } from '@/components/ui';
import { distancia, duracao, hora, nomeMes, plural } from '@/lib/formato';
import { useResource } from '@/lib/hooks';

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 overflow-hidden rounded-[8px] border border-borda bg-card shadow-card">
      <header className="flex items-center justify-between gap-2 border-b border-borda px-5 py-3.5">
        <h2 className="text-md font-bold text-marca">{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

const TONE: Record<DashboardTodayRow['state'], string> = {
  working: 'text-acao',
  on_break: 'text-marca-3',
  done: 'text-texto-2',
  absent: 'text-atencao',
  off: 'text-texto-3',
};

/** Local e distância da marcação, como o app mediu: "Residência · 4 m". */
function onde(p: { locationName: string | null; geoStatus: string; distanceM: number | null }) {
  const geo = GEO_STATUS_LABEL[p.geoStatus as keyof typeof GEO_STATUS_LABEL] ?? '';
  if (p.geoStatus === 'outside') return `Fora da área${p.distanceM != null ? ` · ${distancia(p.distanceM)}` : ''}`;
  if (!p.locationName) return geo;
  return `${p.locationName}${p.distanceM != null ? ` · ${distancia(p.distanceM)}` : ''}`;
}

/** "Maria Aparecida Souza (fictícia)" → "MA". */
const iniciais = (nome: string) =>
  nome
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)
    .map((p) => p[0] ?? '')
    .slice(0, 2)
    .join('')
    .toUpperCase();

/** Situação de agora numa frase: o empregador entende sem abrir nada. */
function situacao(r: DashboardTodayRow, tz: string) {
  const desde = r.last ? hora(r.last.at, tz) : '';
  switch (r.state) {
    case 'working':
      return r.last?.type === 'break_end' ? `Trabalhando · voltou às ${desde}` : `Trabalhando desde ${r.firstIn ? hora(r.firstIn, tz) : desde}`;
    case 'on_break':
      return `Em pausa desde ${desde}`;
    case 'done':
      return `Encerrou às ${desde}`;
    case 'absent':
      return r.expectedStart ? `Ainda não marcou · entrada prevista ${r.expectedStart}` : 'Ainda não marcou';
    case 'off':
      return r.expectedStart ? `Ainda não começou · entrada prevista ${r.expectedStart}` : 'Folga hoje';
  }
}

type Tarefa = { href: string; icon: LucideIcon; titulo: string; detalhe: string; cta: string; urgente?: boolean };

/** Linha da lista "Para fazer agora": o que é, por que e o botão que resolve. */
function Tarefa({ href, icon: Icon, titulo, detalhe, cta, urgente = false }: Tarefa) {
  return (
    <li>
      <Link href={href} className="group flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 hover:bg-realce sm:flex-nowrap">
        <span className="hidden size-10 shrink-0 items-center justify-center rounded-[8px] bg-realce text-marca-3 group-hover:bg-card sm:flex" aria-hidden>
          <Icon size={20} />
        </span>
        <span className="min-w-0 flex-1 basis-full sm:basis-0">
          <span className={`block font-semibold ${urgente ? 'text-atencao' : 'text-texto'}`}>{titulo}</span>
          <span className="block text-sm text-texto-3">{detalhe}</span>
        </span>
        <span className="inline-flex h-9 shrink-0 items-center gap-1 rounded-[8px] border border-borda-forte px-3 text-sm font-semibold text-marca group-hover:border-marca">
          {cta}
          <ChevronRight size={16} aria-hidden />
        </span>
      </Link>
    </li>
  );
}

const MISSING_LABEL: Record<SetupStatus['pending'][number]['missing'][number], string> = {
  contrato: 'contrato',
  local: 'local autorizado',
  horário: 'horário',
  acesso: 'acesso ao app',
};

/** Roteiro de configuração: some sozinho quando tudo está pronto para os funcionários marcarem o ponto. */
function FirstSteps({ setup, canWrite }: { setup: SetupStatus; canWrite: boolean }) {
  const steps = [
    { done: setup.hasLocation, title: 'Cadastrar a casa', hint: 'Endereço e a área (cerca) onde o ponto pode ser marcado.', href: '/painel/locais', cta: 'Cadastrar a casa' },
    { done: setup.hasSchedule, title: 'Criar o horário de trabalho', hint: 'Dias, entrada, saída e almoço. Dá para usar o horário comercial pronto.', href: '/painel/escalas', cta: 'Criar horário' },
    { done: setup.employees > 0, title: 'Cadastrar o funcionário', hint: 'Um passo a passo pede só o necessário.', href: '/painel/funcionarios/novo', cta: 'Cadastrar' },
    {
      done: setup.employees > 0 && setup.pending.length === 0,
      title: 'Deixar tudo pronto para marcar',
      hint: setup.pending.length
        ? setup.pending
            .slice(0, 3)
            .map((p) => `${p.fullName}: falta ${p.missing.map((m) => MISSING_LABEL[m]).join(', ')}`)
            .join(' · ')
        : 'Contrato, local, horário e acesso ao app de cada funcionário.',
      href: setup.pending[0] ? `/painel/funcionarios/${setup.pending[0].employeeId}` : '/painel/funcionarios',
      cta: 'Completar',
    },
  ];
  if (steps.every((s) => s.done)) return null;
  const next = steps.findIndex((s) => !s.done);
  const done = steps.filter((s) => s.done).length;
  return (
    <section className="rounded-[8px] border border-borda bg-card p-5 shadow-card" aria-labelledby="primeiros-passos">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="primeiros-passos" className="text-md font-bold text-marca">
          Primeiros passos
        </h2>
        <p className="text-sm text-texto-3">
          {done} de {steps.length} concluídos
        </p>
      </div>
      <ol className="mt-3 grid items-start gap-2 md:grid-cols-2 xl:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.title} className={`flex flex-col rounded-[8px] border px-3 py-3 ${i === next ? 'border-marca-3 bg-marca-suave' : 'border-borda'}`}>
            <span className="flex items-center gap-2">
              <span className={`flex size-7 shrink-0 items-center justify-center rounded-[8px] text-sm font-bold ${s.done ? 'bg-acao text-white' : i === next ? 'bg-marca text-white' : 'bg-realce text-texto-2'}`} aria-hidden>
                {s.done ? <Check size={16} /> : i + 1}
              </span>
              <span className={`font-semibold ${s.done ? 'text-texto-3' : 'text-texto'}`}>
                {s.title}
                {s.done ? <span className="sr-only"> (concluído)</span> : null}
              </span>
            </span>
            {!s.done ? <span className="mt-1.5 flex-1 text-sm text-texto-2">{s.hint}</span> : null}
            {!s.done && i === next && (canWrite || i !== 2) ? (
              <Link href={s.href} className="mt-3 inline-flex h-9 items-center self-start rounded-[8px] bg-marca px-4 text-sm font-semibold text-white hover:bg-marca-2">
                {s.cta}
              </Link>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function Hoje() {
  const { me, can } = useSession();
  const tz = me.timezone;
  const { data, error, loading, reload } = useResource<DashboardView>('/dashboard');
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorState message={error?.message ?? 'Erro ao carregar.'} onRetry={reload} />;

  const tarefas: Tarefa[] = [];
  if (data.pendingCorrections)
    tarefas.push({ href: '/painel/revisar?aba=ajustes', icon: ListChecks, titulo: plural(data.pendingCorrections, 'pedido de ajuste do app', 'pedidos de ajuste do app'), detalhe: 'O funcionário pediu para incluir ou corrigir uma marcação. Só vale com a sua aprovação.', cta: 'Decidir', urgente: true });
  if (data.openAlerts)
    tarefas.push({ href: '/painel/revisar?aba=ocorrencias', icon: AlertTriangle, titulo: plural(data.openAlerts, 'marcação fora do comum', 'marcações fora do comum'), detalhe: 'Fora da área, sem internet ou com hora diferente. A marcação vale; registre a sua análise.', cta: 'Revisar' });
  if (data.unclosed && can('closings.manage'))
    tarefas.push({ href: '/painel/fechamento', icon: CalendarCheck, titulo: `Fechar ${nomeMes(data.unclosed.month).toLowerCase()}`, detalhe: `${plural(data.unclosed.employees, 'funcionário sem fechamento', 'funcionários sem fechamento')}. Fechar guarda o espelho e pede a ciência no app.`, cta: 'Fechar o mês' });
  if (data.awaitingAcknowledgement)
    tarefas.push({ href: '/painel/fechamento', icon: CalendarCheck, titulo: plural(data.awaitingAcknowledgement, 'mês fechado sem ciência', 'meses fechados sem ciência'), detalhe: 'O funcionário ainda não confirmou no app que conferiu o espelho.', cta: 'Ver' });
  if (data.awaitingEmployee)
    tarefas.push({ href: '/painel/revisar?aba=ajustes', icon: UserCheck, titulo: plural(data.awaitingEmployee, 'proposta sua aguardando o funcionário', 'propostas suas aguardando o funcionário'), detalhe: 'Vale quando ele concordar no app.', cta: 'Ver' });
  if (data.openDataRequests)
    tarefas.push({ href: '/painel/privacidade', icon: ShieldCheck, titulo: plural(data.openDataRequests, 'pedido sobre dados pessoais', 'pedidos sobre dados pessoais'), detalhe: 'LGPD: responda em até 15 dias.', cta: 'Responder' });

  const conta = (st: DashboardTodayRow['state']) => data.today.filter((r) => r.state === st).length;
  // cada indicador com a cor do que significa: verde trabalhando, azul pausa, laranja atenção, neutro contagem
  const resumo: Array<{ rotulo: string; valor: number; dica: string; href: string; icon: LucideIcon; fundo: string; cor: string; atencao?: boolean }> = [
    { rotulo: 'Trabalhando', valor: conta('working'), dica: `de ${plural(data.activeEmployees, 'funcionário ativo', 'funcionários ativos')}`, href: '/painel/funcionarios', icon: BriefcaseBusiness, fundo: 'bg-acao-suave', cor: 'text-acao' },
    { rotulo: 'Em pausa', valor: conta('on_break'), dica: 'intervalo registrado no app', href: '/painel/funcionarios', icon: Coffee, fundo: 'bg-marca-suave', cor: 'text-marca-3' },
    { rotulo: 'Ainda não marcou', valor: conta('absent'), dica: 'a entrada prevista já passou', href: '/painel/funcionarios', icon: AlarmClock, fundo: 'bg-atencao-suave', cor: 'text-atencao', atencao: true },
    { rotulo: 'Marcações hoje', valor: data.punchesToday, dica: 'feitas pelo app', href: '/painel/marcacoes', icon: Fingerprint, fundo: 'bg-realce', cor: 'text-marca' },
  ];

  return (
    <div className="space-y-5">
      <div>
        <PageHeader title="Hoje" {...SECAO.inicio} />
        {data.clockStatus !== 'synced' ? <p className="text-sm text-atencao">{data.clockStatus === 'drift' ? 'Relógio do servidor com defasagem: as marcações seguem registradas e sinalizadas.' : 'Sincronização do relógio em verificação.'}</p> : null}
      </div>

      <FirstSteps setup={data.setup} canWrite={can('employees.write')} />

      {/* resumo do dia: uma faixa só, números separados por linhas finas */}
      <section aria-label="Resumo do dia" className="grid grid-cols-2 overflow-hidden rounded-[8px] border border-borda bg-card shadow-card lg:grid-cols-4">
        {resumo.map((x, i) => (
          <Link
            key={x.rotulo}
            href={x.href}
            className={`group relative overflow-hidden px-5 py-4 transition-[filter] hover:brightness-[0.97] ${x.fundo} ${i % 2 === 1 ? 'border-l border-borda' : ''} ${i >= 2 ? 'border-t border-borda lg:border-t-0' : ''} ${i === 2 ? 'lg:border-l' : ''}`}
          >
            {/* marca d'água: o ícone grande, bem claro, cortado no canto */}
            <x.icon size={88} strokeWidth={1.5} className={`pointer-events-none absolute -right-3 -bottom-5 opacity-[0.12] ${x.cor}`} aria-hidden />
            <span className="relative block min-w-0">
            <span className="block text-sm font-semibold text-texto-2">{x.rotulo}</span>
            <span className={`mt-1 block text-[28px] leading-none font-bold tabular ${x.atencao && x.valor > 0 ? 'text-atencao' : 'text-marca'}`}>{x.valor}</span>
            <span className="mt-1.5 block text-xs text-texto-3">{x.dica}</span>
            </span>
          </Link>
        ))}
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0 space-y-5">
          <Panel title="Para fazer agora" action={tarefas.length ? <span className="text-sm font-semibold text-texto-3 tabular">{plural(tarefas.length, 'item', 'itens')}</span> : null}>
            {tarefas.length ? (
              <ul className="divide-y divide-borda">
                {tarefas.map((t) => (
                  <Tarefa key={t.titulo} {...t} />
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 px-5 py-4 text-sm text-texto-2">
                <Check size={18} className="text-acao" aria-hidden />
                Tudo em dia. Pedidos do app e marcações fora do comum aparecem aqui.
              </p>
            )}
          </Panel>

          <Panel title="Funcionários hoje" action={<Link href="/painel/funcionarios" className="text-sm font-semibold text-marca-3 hover:text-marca">Todos</Link>}>
            {data.today.length ? (
              <ul className="divide-y divide-borda">
                {data.today.map((r) => (
                  <li key={r.employeeId}>
                    <Link href={`/painel/funcionarios/${r.employeeId}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-realce">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-[8px] bg-marca-suave text-sm font-bold text-marca" aria-hidden>
                        {iniciais(r.fullName)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-texto">{r.fullName}</span>
                        <span className={`block text-sm font-semibold ${TONE[r.state]}`}>{situacao(r, tz)}</span>
                        {r.last ? (
                          <span className="block truncate text-xs text-texto-3">
                            Última: {PUNCH_TYPE_LABEL[r.last.type as keyof typeof PUNCH_TYPE_LABEL]} · {onde(r.last)}
                            {r.last.offline ? ' · feita sem internet' : ''}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 text-right tabular">
                        <span className="block text-md font-bold text-texto">{duracao(r.workedSeconds)}</span>
                        <span className="block text-xs text-texto-3">{r.expectedSeconds ? `de ${duracao(r.expectedSeconds)}` : 'sem jornada hoje'}</span>
                        {r.alerts ? <span className="block text-xs font-semibold text-atencao">{plural(r.alerts, 'ocorrência', 'ocorrências')}</span> : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="Nenhum funcionário ativo" action={can('employees.write') ? <Link href="/painel/funcionarios/novo" className="font-semibold text-acao underline">Cadastrar funcionário</Link> : undefined} />
            )}
          </Panel>
        </div>

        <Panel title="Últimas marcações" action={<Link href="/painel/marcacoes" className="text-sm font-semibold text-marca-3 hover:text-marca">Ver todas</Link>}>
          {data.recentPunches.length ? (
            <ol className="px-5 py-2">
              {data.recentPunches.map((p) => (
                <li key={p.id} className="grid grid-cols-[52px_1fr] gap-3">
                  <span className="pt-3 text-right font-bold text-marca tabular">{hora(p.serverTime, tz)}</span>
                  {/* linha do tempo: um fio contínuo à esquerda de cada marcação */}
                  <span className="min-w-0 border-l-2 border-borda py-3 pl-4">
                    <span className="block truncate text-sm">
                      <span className="font-semibold text-texto">{p.employeeName}</span>
                    </span>
                    <span className="block text-sm text-texto-2">{PUNCH_TYPE_LABEL[p.type as keyof typeof PUNCH_TYPE_LABEL]}</span>
                    <span className={`block text-xs ${p.hasAlerts ? 'font-semibold text-atencao' : 'text-texto-3'}`}>
                      {onde(p)}
                      {p.offline ? ' · sem internet' : ''}
                    </span>
                    {p.justification ? <span className="mt-0.5 block text-xs text-texto-2">Motivo: {p.justification}</span> : null}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <Empty title="Nenhuma marcação ainda" description="As marcações feitas no app aparecem aqui na hora." />
          )}
        </Panel>
      </div>
    </div>
  );
}
