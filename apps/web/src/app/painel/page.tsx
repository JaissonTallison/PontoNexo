'use client';
import { GEO_STATUS_LABEL, PUNCH_TYPE_LABEL, type DashboardTodayRow, type DashboardView, type SetupStatus } from '@pontonexo/shared';
import { Check, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useSession } from '@/components/session';
import { SECAO } from '@/components/secoes';
import { Empty, ErrorState, Loading, PageHeader } from '@/components/ui';
import { duracao, hora, nomeMes, plural } from '@/lib/formato';
import { useResource } from '@/lib/hooks';

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-[8px] border border-borda bg-card">
      <header className="flex items-center justify-between gap-2 border-b border-borda px-4 py-3">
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
  if (p.geoStatus === 'outside') return `Fora da área${p.distanceM != null ? ` · ${p.distanceM} m` : ''}`;
  if (!p.locationName) return geo;
  return `${p.locationName}${p.distanceM != null ? ` · ${p.distanceM} m` : ''}`;
}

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

/** Linha da lista "Para fazer agora": o que é, por que e o botão que resolve. */
function Tarefa({ href, titulo, detalhe, cta, urgente = false }: { href: string; titulo: string; detalhe: string; cta: string; urgente?: boolean }) {
  return (
    <li>
      <Link href={href} className="group flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 hover:bg-realce sm:flex-nowrap">
        <span className="min-w-0 flex-1">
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
    <section className="rounded-[8px] border border-borda bg-card p-4" aria-labelledby="primeiros-passos">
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

  const tarefas: Array<{ href: string; titulo: string; detalhe: string; cta: string; urgente?: boolean }> = [];
  if (data.pendingCorrections)
    tarefas.push({ href: '/painel/revisar?aba=ajustes', titulo: plural(data.pendingCorrections, 'pedido de ajuste do app', 'pedidos de ajuste do app'), detalhe: 'O funcionário pediu para incluir ou corrigir uma marcação. Só vale com a sua aprovação.', cta: 'Decidir', urgente: true });
  if (data.openAlerts)
    tarefas.push({ href: '/painel/revisar?aba=ocorrencias', titulo: plural(data.openAlerts, 'marcação fora do comum', 'marcações fora do comum'), detalhe: 'Fora da área, sem internet ou com hora diferente. A marcação vale; registre a sua análise.', cta: 'Revisar' });
  if (data.unclosed && can('closings.manage'))
    tarefas.push({ href: '/painel/fechamento', titulo: `Fechar ${nomeMes(data.unclosed.month).toLowerCase()}`, detalhe: `${plural(data.unclosed.employees, 'funcionário sem fechamento', 'funcionários sem fechamento')}. Fechar guarda o espelho e pede a ciência no app.`, cta: 'Fechar o mês' });
  if (data.awaitingAcknowledgement)
    tarefas.push({ href: '/painel/fechamento', titulo: plural(data.awaitingAcknowledgement, 'mês fechado sem ciência', 'meses fechados sem ciência'), detalhe: 'O funcionário ainda não confirmou no app que conferiu o espelho.', cta: 'Ver' });
  if (data.awaitingEmployee)
    tarefas.push({ href: '/painel/revisar?aba=ajustes', titulo: plural(data.awaitingEmployee, 'proposta sua aguardando o funcionário', 'propostas suas aguardando o funcionário'), detalhe: 'Vale quando ele concordar no app.', cta: 'Ver' });
  if (data.openDataRequests)
    tarefas.push({ href: '/painel/privacidade', titulo: plural(data.openDataRequests, 'pedido sobre dados pessoais', 'pedidos sobre dados pessoais'), detalhe: 'LGPD: responda em até 15 dias.', cta: 'Responder' });

  return (
    <div className="space-y-5">
      <div>
        <PageHeader title="Hoje" {...SECAO.inicio} />
        {data.clockStatus !== 'synced' ? <p className="text-sm text-atencao">{data.clockStatus === 'drift' ? 'Relógio do servidor com defasagem: as marcações seguem registradas e sinalizadas.' : 'Sincronização do relógio em verificação.'}</p> : null}
      </div>

      <FirstSteps setup={data.setup} canWrite={can('employees.write')} />

      <Panel title="Para fazer agora" action={tarefas.length ? <span className="text-sm font-semibold text-texto-3 tabular">{tarefas.length}</span> : null}>
        {tarefas.length ? (
          <ul className="divide-y divide-borda">
            {tarefas.map((t) => (
              <Tarefa key={t.titulo} {...t} />
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-2 px-4 py-4 text-sm text-texto-2">
            <Check size={18} className="text-acao" aria-hidden />
            Tudo em dia. Pedidos do app e marcações fora do comum aparecem aqui.
          </p>
        )}
      </Panel>

      <div className="grid gap-5 xl:grid-cols-[3fr_2fr]">
        <Panel title="Funcionários hoje" action={<Link href="/painel/funcionarios" className="text-sm font-semibold text-marca-3 hover:text-marca">Todos</Link>}>
          {data.today.length ? (
            <ul className="divide-y divide-borda">
              {data.today.map((r) => (
                <li key={r.employeeId}>
                  <Link href={`/painel/funcionarios/${r.employeeId}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-realce sm:flex-nowrap">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-texto">{r.fullName}</span>
                      <span className={`block text-sm font-semibold ${TONE[r.state]}`}>{situacao(r, tz)}</span>
                      {r.last ? (
                        <span className="block text-xs text-texto-3">
                          Última: {PUNCH_TYPE_LABEL[r.last.type as keyof typeof PUNCH_TYPE_LABEL]} · {onde(r.last)}
                          {r.last.offline ? ' · feita sem internet' : ''}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-right tabular">
                      <span className="block font-bold text-texto">{r.workedSeconds ? duracao(r.workedSeconds) : '—'}</span>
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

        <Panel title="Últimas marcações" action={<Link href="/painel/marcacoes" className="text-sm font-semibold text-marca-3 hover:text-marca">Ver todas</Link>}>
          {data.recentPunches.length ? (
            <ul className="divide-y divide-borda">
              {data.recentPunches.map((p) => (
                <li key={p.id} className="flex gap-3 px-4 py-2.5 text-sm">
                  <span className="w-12 shrink-0 font-bold text-marca tabular">{hora(p.serverTime, tz)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">
                      <span className="font-semibold">{p.employeeName}</span> <span className="text-texto-3">· {PUNCH_TYPE_LABEL[p.type as keyof typeof PUNCH_TYPE_LABEL]}</span>
                    </span>
                    <span className={`block text-xs ${p.hasAlerts ? 'font-semibold text-atencao' : 'text-texto-3'}`}>
                      {onde(p)}
                      {p.offline ? ' · sem internet' : ''}
                    </span>
                    {p.justification ? <span className="block text-xs text-texto-2">Motivo: {p.justification}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Nenhuma marcação ainda" description="As marcações feitas no app aparecem aqui na hora." />
          )}
        </Panel>
      </div>
    </div>
  );
}
