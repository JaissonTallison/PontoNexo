'use client';
import type { Page } from '@pontonexo/shared';
import { ArrowLeft, CornerDownLeft, Search, User, FileText } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';

type Pessoa = { id: string; fullName: string; cpfMasked: string; jobRoleName: string | null; status: string };
type Resultado = { href: string; titulo: string; detalhe: string; tipo: 'pessoa' | 'tela' };

/** Telas e ações do painel, com as palavras que o empregador costuma usar para chegar nelas. */
const TELAS: Array<{ href: string; titulo: string; detalhe: string; chaves: string }> = [
  { href: '/painel', titulo: 'Hoje', detalhe: 'O que precisa de você e quem está trabalhando', chaves: 'inicio painel agora situacao' },
  { href: '/painel/funcionarios', titulo: 'Funcionários', detalhe: 'Lista e cadastro de cada funcionário', chaves: 'empregado empregada pessoas equipe' },
  { href: '/painel/funcionarios/novo', titulo: 'Cadastrar funcionário', detalhe: 'Passo a passo: dados, contrato, horário, local e acesso', chaves: 'novo adicionar contratar admissao' },
  { href: '/painel/revisar?aba=ajustes', titulo: 'Pedidos de ajuste', detalhe: 'Para decidir: o que o funcionário pediu no app', chaves: 'correcao esqueci aprovar recusar pedido decidir' },
  { href: '/painel/revisar?aba=ocorrencias', titulo: 'Marcações fora do comum', detalhe: 'Para decidir: fora da área, sem internet, hora diferente', chaves: 'ocorrencia alerta fora area revisar decidir' },
  { href: '/painel/marcacoes', titulo: 'Marcações', detalhe: 'Todas as marcações feitas no app', chaves: 'ponto registros batidas historico' },
  { href: '/painel/documentos', titulo: 'Documentos', detalhe: 'Espelho, relatório, comprovantes e acordo para imprimir', chaves: 'imprimir pdf espelho relatorio comprovante acordo' },
  { href: '/painel/fechamento', titulo: 'Fechar o mês', detalhe: 'Resumo de todos, fechamento e planilha para o contador', chaves: 'folha fechamento contador exportar csv' },
  { href: '/painel/espelho', titulo: 'Espelho na tela', detalhe: 'Conferir o mês de um funcionário dia a dia', chaves: 'espelho ponto mes' },
  { href: '/painel/locais', titulo: 'Casa e regra do ponto', detalhe: 'Locais, área em metros e onde o ponto pode ser marcado', chaves: 'local endereco mapa raio metros cerca distancia' },
  { href: '/painel/escalas', titulo: 'Horários e feriados', detalhe: 'Horário de trabalho, escalas e feriados', chaves: 'escala jornada horario feriado 12x36' },
  { href: '/painel/configuracoes', titulo: 'Dados da casa', detalhe: 'Nome, CPF e endereço do empregador', chaves: 'empregador configuracao cpf' },
  { href: '/painel/privacidade', titulo: 'Privacidade (LGPD)', detalhe: 'Pedidos sobre dados pessoais', chaves: 'lgpd dados titular' },
  { href: '/painel/conta', titulo: 'Minha conta', detalhe: 'Trocar a senha', chaves: 'senha conta perfil' },
  { href: '/painel/ajuda', titulo: 'Ajuda', detalhe: 'Explicações de cada tela', chaves: 'ajuda duvida como' },
];

/** Minúsculas e sem acento: "José" e "jose" encontram a mesma coisa. */
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Busca no topo do painel: funcionários (nome ou CPF) e telas.
 * No computador fica sempre visível; no celular abre por um botão e ocupa a barra inteira.
 * Atalho: "/" ou Ctrl+K põe o cursor na busca.
 */
export function BuscaGlobal() {
  const router = useRouter();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [termo, setTermo] = useState('');
  const [aberta, setAberta] = useState(false);
  const [celular, setCelular] = useState(false);
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [ativo, setAtivo] = useState(0);

  const t = termo.trim();

  // funcionários: espera a pessoa parar de digitar e ignora respostas atrasadas
  useEffect(() => {
    if (t.length < 2) {
      setPessoas([]);
      setBuscando(false);
      return;
    }
    let vale = true;
    setBuscando(true);
    const id = setTimeout(() => {
      api
        .get<Page<Pessoa>>(`/employees?status=all&pageSize=6&search=${encodeURIComponent(t)}`)
        .then((r) => vale && setPessoas(r.items))
        .catch(() => vale && setPessoas([]))
        .finally(() => vale && setBuscando(false));
    }, 250);
    return () => {
      vale = false;
      clearTimeout(id);
    };
  }, [t]);

  const resultados = useMemo<Resultado[]>(() => {
    if (!t) return [];
    const q = norm(t);
    const telas = TELAS.filter((x) => norm(`${x.titulo} ${x.detalhe} ${x.chaves}`).includes(q)).slice(0, 5);
    return [
      ...pessoas.map((p) => ({
        href: `/painel/funcionarios/${p.id}`,
        titulo: p.fullName,
        detalhe: [p.jobRoleName, p.cpfMasked, p.status === 'active' ? null : 'desligado'].filter(Boolean).join(' · '),
        tipo: 'pessoa' as const,
      })),
      ...telas.map((x) => ({ href: x.href, titulo: x.titulo, detalhe: x.detalhe, tipo: 'tela' as const })),
    ];
  }, [t, pessoas]);

  useEffect(() => setAtivo(0), [resultados.length, t]);

  // atalho de teclado e fechar ao clicar fora
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      const digitando = alvo && (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.tagName === 'SELECT' || alvo.isContentEditable);
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !digitando)) {
        e.preventDefault();
        setCelular(true);
        setAberta(true);
        inputRef.current?.focus();
      }
    };
    const fora = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setAberta(false);
    };
    document.addEventListener('keydown', tecla);
    document.addEventListener('mousedown', fora);
    return () => {
      document.removeEventListener('keydown', tecla);
      document.removeEventListener('mousedown', fora);
    };
  }, []);

  useEffect(() => {
    if (celular) inputRef.current?.focus();
  }, [celular]);

  function ir(r: Resultado) {
    setTermo('');
    setAberta(false);
    setCelular(false);
    inputRef.current?.blur();
    router.push(r.href);
  }

  function fechar() {
    setAberta(false);
    setCelular(false);
    setTermo('');
  }

  const mostrar = aberta && t.length > 0;
  const pessoasN = resultados.filter((r) => r.tipo === 'pessoa').length;

  return (
    <>
      <button
        type="button"
        onClick={() => setCelular(true)}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] text-marca hover:bg-realce md:hidden"
        aria-label="Buscar funcionário ou tela"
      >
        <Search size={22} aria-hidden />
      </button>

      <div
        ref={boxRef}
        className={`${celular ? 'fixed inset-x-0 top-0 z-40 flex h-[57px] items-center gap-2 bg-card px-2 shadow-barra' : 'hidden'} md:relative md:inset-auto md:z-auto md:flex md:h-auto md:w-full md:max-w-md md:bg-transparent md:p-0 md:shadow-none`}
      >
        {celular ? (
          <button type="button" onClick={fechar} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] text-marca hover:bg-realce md:hidden" aria-label="Fechar a busca">
            <ArrowLeft size={22} aria-hidden />
          </button>
        ) : null}
        <div className="relative w-full">
          <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-3" aria-hidden />
          <input
            ref={inputRef}
            type="search"
            value={termo}
            onChange={(e) => {
              setTermo(e.target.value);
              setAberta(true);
            }}
            onFocus={() => setAberta(true)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setAtivo((a) => Math.min(a + 1, resultados.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setAtivo((a) => Math.max(a - 1, 0));
              } else if (e.key === 'Enter' && resultados[ativo]) {
                e.preventDefault();
                ir(resultados[ativo]);
              } else if (e.key === 'Escape') {
                fechar();
                inputRef.current?.blur();
              }
            }}
            placeholder="Buscar funcionário ou tela"
            aria-label="Buscar funcionário, CPF ou tela"
            role="combobox"
            aria-expanded={mostrar}
            aria-controls={listId}
            aria-activedescendant={mostrar && resultados[ativo] ? `${listId}-${ativo}` : undefined}
            autoComplete="off"
            className="h-10 w-full rounded-[8px] border border-borda bg-fundo pr-3 pl-10 text-sm lg:pr-10 text-texto placeholder:text-texto-3 focus:border-marca-3 focus:bg-card focus:outline-none"
          />
          {termo ? null : (
            <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-[4px] border border-borda px-1.5 text-xs text-texto-3 lg:block" aria-hidden>
              /
            </kbd>
          )}

          {mostrar ? (
            <div className="absolute inset-x-0 top-full mt-2 max-h-[70vh] md:right-auto md:w-max md:min-w-full md:max-w-[min(420px,90vw)] overflow-y-auto rounded-[8px] border border-borda bg-card p-1 shadow-flutuante">
              {resultados.length ? (
                <ul id={listId} role="listbox" aria-label="Resultados da busca">
                  {resultados.map((r, i) => (
                    <li key={r.href + r.titulo} id={`${listId}-${i}`} role="option" aria-selected={i === ativo}>
                      {i === 0 && pessoasN ? <p className="px-3 pt-2 pb-1 text-xs font-semibold text-texto-3">Funcionários</p> : null}
                      {i === pessoasN ? <p className="px-3 pt-2 pb-1 text-xs font-semibold text-texto-3">Telas</p> : null}
                      <button
                        type="button"
                        onMouseEnter={() => setAtivo(i)}
                        onClick={() => ir(r)}
                        className={`flex w-full items-center gap-3 rounded-[8px] px-3 py-2 text-left ${i === ativo ? 'bg-realce' : ''}`}
                      >
                        {r.tipo === 'pessoa' ? <User size={18} className="shrink-0 text-marca-3" aria-hidden /> : <FileText size={18} className="shrink-0 text-marca-3" aria-hidden />}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-texto">{r.titulo}</span>
                          {r.detalhe ? <span className="block truncate text-xs text-texto-3">{r.detalhe}</span> : null}
                        </span>
                        {i === ativo ? <CornerDownLeft size={16} className="hidden shrink-0 text-texto-3 md:block" aria-hidden /> : null}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-3 py-3 text-sm text-texto-3">{buscando ? 'Buscando…' : `Nada encontrado para "${t}". Tente o nome, parte do CPF ou o nome de uma tela.`}</p>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
