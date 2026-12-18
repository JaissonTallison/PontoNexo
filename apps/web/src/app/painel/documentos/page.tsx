'use client';
import { addDays } from '@pontonexo/shared';
import { CalendarCheck, Download, FileText, Printer } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { EmployeeSelect } from '@/components/filtros';
import { useSession } from '@/components/session';
import { SECAO } from '@/components/secoes';
import { Input, Notice, PageHeader, Segmented } from '@/components/ui';
import { qs } from '@/lib/api';
import { hojeLocal, mesAnterior, mesAtual, nomeMes } from '@/lib/formato';

/** Último dia do mês (AAAA-MM-DD). */
function ultimoDia(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`;
}

/** Dias entre duas datas AAAA-MM-DD, contando as duas pontas. */
function diasNoPeriodo(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

type Doc = {
  id: 'espelho' | 'relatorio' | 'comprovantes' | 'acordo';
  titulo: string;
  base: string;
  texto: string;
  acao: string;
  pdf?: boolean;
  precisaFuncionario?: boolean;
};

const DOCS: Doc[] = [
  {
    id: 'espelho',
    titulo: 'Espelho de ponto',
    base: 'Portaria MTP 671/2021, art. 84 · LC 150/2015, art. 12',
    texto: 'Marcações de cada dia, horas trabalhadas, extras, noturnas, faltas e ajustes, com campo para as duas assinaturas. É o mesmo documento que o funcionário recebe no app. Com "Todos", sai um espelho por funcionário, cada um numa folha.',
    acao: 'Abrir para imprimir',
  },
  {
    id: 'relatorio',
    titulo: 'Relatório de marcações',
    base: 'Para fiscalização, perícia ou conferência',
    texto: 'Todas as marcações do período com NSR, hora, local, distância e precisão do GPS, origem (online ou sem internet), justificativas e as marcações desconsideradas ou incluídas por ajuste. Termina com a verificação da cadeia de integridade.',
    acao: 'Abrir para imprimir',
  },
  {
    id: 'comprovantes',
    titulo: 'Comprovantes de marcação',
    base: 'Portaria MTP 671/2021 · um por página',
    texto: 'O comprovante assinado de cada marcação do período, com NSR e código de verificação, num único PDF. O funcionário recebe cada um no app na hora em que marca.',
    acao: 'Baixar PDF',
    pdf: true,
  },
  {
    id: 'acordo',
    titulo: 'Acordo escrito do contrato',
    base: 'LC 150/2015, arts. 2º (§§ 4º e 5º), 10, 11 e 13',
    texto: 'Modelo preenchido com os dados do contrato: compensação ou banco de horas, escala 12x36, redução do intervalo e viagem, conforme o que está combinado. Para imprimir em duas vias e assinar com duas testemunhas.',
    acao: 'Abrir para imprimir',
    precisaFuncionario: true,
  },
];

export default function Documentos() {
  const { me } = useSession();
  const tz = me.timezone;
  const hoje = hojeLocal(tz);
  const [modo, setModo] = useState<'mes' | 'periodo'>('mes');
  const [month, setMonth] = useState(mesAnterior(mesAtual(tz)));
  const [from, setFrom] = useState(addDays(hoje, -6));
  const [to, setTo] = useState(hoje);
  const [employeeId, setEmployeeId] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [abrindo, setAbrindo] = useState<Doc['id'] | null>(null);

  const de = modo === 'mes' ? `${month}-01` : from;
  const ate = modo === 'mes' ? (ultimoDia(month) > hoje ? hoje : ultimoDia(month)) : to;
  const dias = diasNoPeriodo(de, ate);
  const periodoInvalido = !de || !ate || de > ate ? 'A data inicial precisa vir antes da final.' : dias > 62 ? 'Escolha no máximo 62 dias por documento.' : de > hoje ? 'O período ainda não começou.' : null;

  function url(d: Doc): string {
    const q = qs({ from: de, to: ate, employeeId: employeeId || undefined });
    if (d.id === 'espelho') return `/api/documents/timesheets${q}`;
    if (d.id === 'relatorio') return `/api/documents/punches${q}`;
    if (d.id === 'comprovantes') return `/api/documents/receipts.pdf${q}`;
    return `/api/documents/agreements/${employeeId}${qs({ from: de, to: ate })}`;
  }

  /**
   * Busca o documento antes de mostrar: se a API recusar (sem acordo, período longo demais),
   * a mensagem aparece aqui, em vez de uma página de erro na aba nova.
   * A aba abre já no clique para o navegador não bloquear como pop-up.
   */
  async function abrir(d: Doc) {
    setErro(null);
    setAbrindo(d.id);
    const aba = d.pdf ? null : window.open('', '_blank');
    try {
      const res = await fetch(url(d), { credentials: 'same-origin' });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        throw new Error(body?.message ?? 'Não foi possível gerar o documento.');
      }
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      if (d.pdf) {
        const a = document.createElement('a');
        a.href = href;
        a.download = `comprovantes-ponto-${de}-a-${ate}.pdf`;
        a.click();
      } else if (aba) {
        aba.location.href = href;
      } else {
        window.location.href = href;
      }
      setTimeout(() => URL.revokeObjectURL(href), 60_000);
    } catch (e) {
      aba?.close();
      setErro(e instanceof Error ? e.message : 'Não foi possível gerar o documento.');
    } finally {
      setAbrindo(null);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Documentos" {...SECAO.documentos} />

      <section className="rounded-[8px] border border-borda bg-card p-4" aria-labelledby="doc-filtros">
        <h2 id="doc-filtros" className="text-md font-bold text-marca">
          1. Escolha o período e o funcionário
        </h2>
        <div className="mt-3 grid gap-3 md:grid-cols-[auto_1fr_1fr] md:items-end">
          <Segmented
            label="Período"
            value={modo}
            onChange={setModo}
            options={[
              { value: 'mes', label: 'Mês' },
              { value: 'periodo', label: 'Datas' },
            ]}
          />
          {modo === 'mes' ? (
            <Input label="Mês" type="month" value={month} max={mesAtual(tz)} onChange={(e) => e.target.value && setMonth(e.target.value)} />
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Input label="De" type="date" value={from} max={hoje} onChange={(e) => setFrom(e.target.value)} />
              <Input label="Até" type="date" value={to} max={hoje} onChange={(e) => setTo(e.target.value)} />
            </div>
          )}
          <EmployeeSelect value={employeeId} onChange={setEmployeeId} allowAll />
        </div>
        <p className="mt-2 text-sm text-texto-3">
          {periodoInvalido ? (
            <span className="font-semibold text-atencao">{periodoInvalido}</span>
          ) : (
            <>
              {modo === 'mes' ? <span className="first-letter:uppercase">{nomeMes(month)}</span> : null}
              {modo === 'mes' ? ' · ' : ''}
              {de.split('-').reverse().join('/')} a {ate.split('-').reverse().join('/')} · {dias} {dias === 1 ? 'dia' : 'dias'} · {employeeId ? 'um funcionário' : 'todos os funcionários ativos'}
            </>
          )}
        </p>
      </section>

      {erro ? <Notice tone="error">{erro}</Notice> : null}

      <section aria-labelledby="doc-lista">
        <h2 id="doc-lista" className="mb-2 text-md font-bold text-marca">
          2. Abra o documento
        </h2>
        <ul className="grid gap-3 lg:grid-cols-2">
          {DOCS.map((d) => {
            const falta = d.precisaFuncionario && !employeeId;
            const bloqueado = Boolean(periodoInvalido) || falta;
            return (
              <li key={d.id} className="flex flex-col rounded-[8px] border border-borda bg-card p-4">
                <span className="flex items-start gap-3">
                  <FileText size={20} className="mt-0.5 shrink-0 text-marca-3" aria-hidden />
                  <span className="min-w-0">
                    <span className="block font-bold text-texto">{d.titulo}</span>
                    <span className="block text-xs font-semibold text-texto-3">{d.base}</span>
                  </span>
                </span>
                <p className="mt-2 flex-1 text-sm text-texto-2">{d.texto}</p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={bloqueado || abrindo !== null}
                    onClick={() => void abrir(d)}
                    className="inline-flex h-10 items-center gap-2 rounded-[8px] bg-marca px-4 text-sm font-semibold text-white hover:bg-marca-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {d.pdf ? <Download size={18} aria-hidden /> : <Printer size={18} aria-hidden />}
                    {abrindo === d.id ? 'Gerando…' : d.acao}
                  </button>
                  {falta ? <span className="text-sm text-texto-3">Escolha um funcionário acima.</span> : null}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-sm text-texto-3">O documento abre numa aba nova. Para guardar, use Imprimir e escolha &quot;Salvar como PDF&quot;.</p>
      </section>

      <section className="rounded-[8px] border border-borda bg-card" aria-labelledby="doc-mes">
        <h2 id="doc-mes" className="border-b border-borda px-4 py-3 text-md font-bold text-marca">
          Fim do mês
        </h2>
        <ul className="divide-y divide-borda">
          <li>
            <Link href="/painel/fechamento" className="flex items-center gap-3 px-4 py-3 hover:bg-realce">
              <CalendarCheck size={20} className="shrink-0 text-marca-3" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-texto">Fechar o mês</span>
                <span className="block text-sm text-texto-3">Resumo de todos, fechamento, ciência do funcionário e planilha para o contador.</span>
              </span>
            </Link>
          </li>
          <li>
            <Link href="/painel/espelho" className="flex items-center gap-3 px-4 py-3 hover:bg-realce">
              <FileText size={20} className="shrink-0 text-marca-3" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-texto">Espelho na tela, por funcionário</span>
                <span className="block text-sm text-texto-3">Conferir dia a dia, fechar ou reabrir o mês de um funcionário.</span>
              </span>
            </Link>
          </li>
        </ul>
      </section>
    </div>
  );
}
