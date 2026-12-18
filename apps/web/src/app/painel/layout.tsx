'use client';
import type { Permission } from '@pontonexo/shared';
import { ROLE_LABEL } from '@pontonexo/shared';
import {
  Gauge,
  ListChecks,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  FileText,
  ALargeSmall,
  ChevronDown,
  LogOut,
  User,
  CircleHelp,
  Users,
  X,
  Bell,
  ChevronRight,
} from 'lucide-react';
import type { DashboardBadges, TimeView } from '@pontonexo/shared';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { plural } from '@/lib/formato';
import { hora } from '@/lib/formato';
import { useResource, useServerClock } from '@/lib/hooks';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BuscaGlobal } from '@/components/busca-global';
import { SessionProvider, useSession } from '@/components/session';
import { useVersao } from '@/components/versao';
import { Empty } from '@/components/ui';

interface NavItem {
  href: string;
  label: string;
  icon: typeof Gauge;
  perm: Permission;
  /** outras telas que pertencem a este item (o item fica marcado nelas) */
  also?: string[];
  /** número de pendências mostrado ao lado do item */
  badge?: (b: DashboardBadges) => number;
}

/** Cinco itens, na linguagem do dia a dia: o que acontece hoje, quem trabalha, o que decidir, o que imprimir e como configurar. */
const NAV: NavItem[] = [
  { href: '/painel', label: 'Hoje', icon: Gauge, perm: 'employer.read', also: ['/painel/marcacoes'] },
  { href: '/painel/funcionarios', label: 'Funcionários', icon: Users, perm: 'employees.read' },
  { href: '/painel/revisar', label: 'Para decidir', icon: ListChecks, perm: 'punches.read', also: ['/painel/correcoes', '/painel/ocorrencias'], badge: (b) => b.pendingCorrections + b.openAlerts },
  { href: '/painel/documentos', label: 'Documentos', icon: FileText, perm: 'timesheets.read', also: ['/painel/fechamento', '/painel/espelho'] },
  {
    href: '/painel/locais',
    label: 'Configurações',
    icon: Settings,
    perm: 'employees.read',
    also: ['/painel/escalas', '/painel/configuracoes', '/painel/privacidade', '/painel/conta'],
    badge: (b) => b.overdueDataRequests,
  },
];

const FONT_KEY = 'pn_letra_maior';

/** Letra maior para quem enxerga pouco: aumenta toda a escala tipográfica do painel e fica guardada no aparelho. */
function useBigText() {
  const [big, setBig] = useState(false);
  useEffect(() => {
    let on = false;
    try {
      on = localStorage.getItem(FONT_KEY) === '1';
    } catch {
      on = false;
    }
    setBig(on);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('letra-maior', big);
    return () => document.documentElement.classList.remove('letra-maior');
  }, [big]);
  const toggle = () =>
    setBig((v) => {
      try {
        localStorage.setItem(FONT_KEY, v ? '0' : '1');
      } catch {
        // sem armazenamento: vale só nesta visita
      }
      return !v;
    });
  return { big, toggle };
}

/** Avisos do sino: o que espera uma decisão do empregador, com o atalho para a tela certa. */
function avisos(b: DashboardBadges | null) {
  if (!b) return [];
  return [
    { n: b.pendingCorrections, href: '/painel/correcoes', texto: plural(b.pendingCorrections, 'pedido de ajuste para decidir', 'pedidos de ajuste para decidir') },
    { n: b.openAlerts, href: '/painel/ocorrencias', texto: plural(b.openAlerts, 'ocorrência para revisar', 'ocorrências para revisar') },
    { n: b.overdueDataRequests, href: '/painel/privacidade', texto: plural(b.overdueDataRequests, 'pedido de privacidade (LGPD) vencido', 'pedidos de privacidade (LGPD) vencidos') },
  ].filter((a) => a.n > 0);
}

/** Barra superior: empregador, data, hora oficial, sino de avisos e menu do usuário. */
function TopBar({ onMenu, collapsed, badges }: { onMenu: () => void; collapsed: boolean; badges: DashboardBadges | null }) {
  const { me } = useSession();
  const router = useRouter();
  const path = usePathname();
  const tz = me.timezone;
  const time = useResource<TimeView>('/time');
  const { now } = useServerClock(time.data?.serverTime ?? null);
  const text = useBigText();
  const [userOpen, setUserOpen] = useState(false);
  const [sinoOpen, setSinoOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setUserOpen(false);
    setSinoOpen(false);
  }, [path]);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setUserOpen(false);
        setSinoOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const clock = time.data?.clockStatus;
  const lista = avisos(badges);
  const total = lista.reduce((t, a) => t + a.n, 0);
  const longDate = new Intl.DateTimeFormat('pt-BR', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  const initials = me.user.name.replace(/\(.*?\)/g, '').trim().split(/\s+/).map((p) => p[0] ?? '').slice(0, 2).join('').toUpperCase();

  return (
    <header ref={ref} className="sticky top-0 z-20 flex items-center justify-between gap-3 bg-card px-4 py-2 shadow-barra print:hidden">
      <div className="flex min-w-0 items-center gap-3">
        <button className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] text-marca hover:bg-realce" onClick={onMenu} aria-label={collapsed ? 'Expandir menu' : 'Recolher ou abrir menu'} title={collapsed ? 'Expandir menu' : 'Recolher menu'}>
          <span className="lg:hidden">
            <Menu size={22} aria-hidden />
          </span>
          <span className="hidden lg:block">{collapsed ? <PanelLeftOpen size={22} aria-hidden /> : <PanelLeftClose size={22} aria-hidden />}</span>
        </button>
        <div className="min-w-0">
          <p className="truncate font-bold text-marca">{me.active?.employerName}</p>
          <p className="truncate text-xs text-texto-3 first-letter:uppercase">{longDate}</p>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 justify-end md:min-w-[220px] md:justify-center md:px-2 lg:px-4">
        <BuscaGlobal />
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-3">
        <div className="hidden border-r border-borda pr-4 text-right sm:block" title={clock === 'synced' ? 'Relógio do servidor conferido com a hora oficial (NTP.br)' : 'Sincronização do relógio em verificação'}>
          <p className="text-lg leading-none font-bold text-marca tabular">{hora(now.toISOString(), tz, true)}</p>
          <p className={`mt-0.5 text-xs ${clock === 'synced' ? 'hidden text-texto-3 lg:block' : 'text-atencao'}`}>{clock === 'synced' ? 'Hora oficial sincronizada' : clock === 'drift' ? 'Relógio com defasagem' : 'Relógio em verificação'}</p>
        </div>

        <div className="relative">
          <button
            onClick={() => {
              setSinoOpen(!sinoOpen);
              setUserOpen(false);
            }}
            className="relative flex h-10 w-10 items-center justify-center rounded-[8px] text-marca hover:bg-realce"
            aria-expanded={sinoOpen}
            aria-label={total ? `Avisos: ${total} pendentes` : 'Avisos: nada pendente'}
            title="Avisos"
          >
            <Bell size={22} aria-hidden />
            {total ? (
              <span className="absolute -top-0.5 -right-0.5 rounded-[6px] bg-marcador px-1 text-[11px] font-bold text-marca tabular" aria-hidden>
                {total > 99 ? '99+' : total}
              </span>
            ) : null}
          </button>
          {sinoOpen ? (
            <div className="absolute right-0 mt-2 w-[min(340px,calc(100vw-24px))] rounded-[8px] border border-borda bg-card shadow-flutuante">
              <p className="border-b border-borda px-4 py-3 font-bold text-marca">Avisos</p>
              {lista.length ? (
                <ul className="p-1">
                  {lista.map((a) => (
                    <li key={a.href}>
                      <Link href={a.href} className="group flex items-center gap-2 rounded-[8px] px-3 py-2.5 text-sm hover:bg-realce">
                        <span className="flex-1 font-semibold text-texto">{a.texto}</span>
                        <ChevronRight size={16} className="text-texto-3 group-hover:text-marca" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-4 text-sm text-texto-2">Nada esperando por você agora.</p>
              )}
            </div>
          ) : null}
        </div>

        <div className="relative">
          <button
            onClick={() => {
              setUserOpen(!userOpen);
              setSinoOpen(false);
            }}
            className="flex items-center gap-2 rounded-[8px] px-2 py-1 hover:bg-realce"
            aria-expanded={userOpen}
            aria-label="Menu do usuário"
          >
            <span className="flex size-9 items-center justify-center rounded-[8px] bg-marca-suave text-sm font-bold text-marca" aria-hidden>
              {initials}
            </span>
            <span className="hidden text-left md:block">
              <span className="block text-sm font-semibold">{me.user.name}</span>
              <span className="block text-xs text-texto-3">{me.active ? ROLE_LABEL[me.active.role] : ''}</span>
            </span>
            <ChevronDown size={16} className="text-texto-3" aria-hidden />
          </button>
          {userOpen ? (
            <div className="absolute right-0 mt-2 w-60 rounded-[8px] border border-borda bg-card p-1 shadow-flutuante">
              <Link href="/painel/conta" className="flex items-center gap-2 rounded-[8px] px-3 py-2.5 text-sm hover:bg-realce">
                <User size={18} className="text-marca" aria-hidden /> Minha conta e senha
              </Link>
              <Link href="/painel/ajuda" className="flex items-center gap-2 rounded-[8px] px-3 py-2.5 text-sm hover:bg-realce">
                <CircleHelp size={18} className="text-marca" aria-hidden /> Ajuda e explicações
              </Link>
              <button onClick={text.toggle} aria-pressed={text.big} className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2.5 text-left text-sm hover:bg-realce">
                <ALargeSmall size={18} className="text-marca" aria-hidden /> {text.big ? 'Voltar à letra normal' : 'Letra maior'}
              </button>
              <button
                onClick={async () => {
                  await api.post('/auth/logout').catch(() => undefined);
                  router.replace('/entrar');
                }}
                className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2.5 text-left text-sm text-perigo hover:bg-perigo-suave"
              >
                <LogOut size={18} aria-hidden /> Sair
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}

/** Rodapé do painel: versão do sistema (a mesma citada nos comprovantes) e a base legal do registro. */
function Rodape() {
  const versao = useVersao();
  return (
    <footer className="mt-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-borda py-4 text-xs text-texto-3 print:hidden">
      <p>
        <span className="font-semibold text-texto-2">PontoNexo</span> · versão <span className="tabular">{versao}</span>
      </p>
      <p>Registro eletrônico conforme LC 150/2015, art. 12 · sem certificação REP-P</p>
      <Link href="/painel/ajuda" className="font-semibold text-marca-3 hover:text-marca">
        Ajuda
      </Link>
    </footer>
  );
}

const COLLAPSE_KEY = 'pn_menu_recolhido';

function Shell({ children }: { children: ReactNode }) {
  const { me, can } = useSession();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [animar, setAnimar] = useState(false);
  const badges = useResource<DashboardBadges>(`/dashboard/badges?_=${encodeURIComponent(path)}`);
  // o conteúdo rola dentro do <main>: ao trocar de tela, volta ao topo (o Next só faz isso com a janela)
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [path]);
  // etiqueta do item no menu recolhido (posição fixa: o menu tem rolagem própria e cortaria a etiqueta)
  const [tip, setTip] = useState<{ label: string; top: number; left: number } | null>(null);
  const showTip = (label: string, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setTip({ label, top: r.top + r.height / 2, left: r.right + 10 });
  };
  useEffect(() => {
    setTip(null);
  }, [path, collapsed]);
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1');
    } catch {
      setCollapsed(false);
    }
  }, []);
  const toggle = () => {
    // celular/tablet: abre a gaveta; computador: recolhe ou expande o menu
    if (window.matchMedia('(min-width: 1024px)').matches) {
      setAnimar(true);
      setCollapsed((c) => {
        try {
          localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
        } catch {
          // sem armazenamento: vale só nesta visita
        }
        return !c;
      });
    } else setOpen(true);
  };

  if (!me.active || me.active.role === 'employee') {
    return (
      <Empty
        title="O ponto do funcionário é pelo aplicativo"
        action={
          <Link href="/app" className="font-semibold text-acao underline">
            Como instalar o aplicativo
          </Link>
        }
      />
    );
  }
  const items = NAV.filter((n) => can(n.perm));
  const link = ({ href, label, icon: Icon, badge, also = [] }: NavItem, mini: boolean) => {
    const active = (href === '/painel' ? path === '/painel' : path.startsWith(href)) || also.some((a) => path.startsWith(a));
    const n = badge && badges.data ? badge(badges.data) : 0;
    const tipText = n ? `${label} · ${n}` : label;
    return (
      <li key={href}>
        <Link
          href={href}
          onClick={() => setOpen(false)}
          aria-current={active ? 'page' : undefined}
          onMouseEnter={mini ? (e) => showTip(tipText, e.currentTarget) : undefined}
          onMouseLeave={mini ? () => setTip(null) : undefined}
          onFocus={mini ? (e) => showTip(tipText, e.currentTarget) : undefined}
          onBlur={mini ? () => setTip(null) : undefined}
          className={`relative flex h-11 items-center gap-3 overflow-hidden rounded-[8px] pr-3 pl-5 text-sm font-semibold ${active ? 'bg-marca-3 text-white' : 'text-white/80 hover:bg-marca-2 hover:text-white'}`}
        >
          <Icon size={20} className="shrink-0 text-marcador" aria-hidden />
          <span className={`flex-1 whitespace-nowrap transition-opacity duration-200 ${mini ? 'opacity-0' : 'opacity-100 delay-100'}`}>{label}</span>
          {n ? (
            <span className={`absolute rounded-[6px] bg-marcador font-bold text-marca tabular transition-all duration-300 ${mini ? 'top-0.5 right-0.5 px-1 text-[11px]' : 'top-1/2 right-3 -translate-y-1/2 px-1.5 text-xs'}`}>
              <span className="sr-only">, pendências: </span>
              {n > 99 ? '99+' : n}
            </span>
          ) : null}
        </Link>
      </li>
    );
  };
  const nav = (mini: boolean) => (
    <nav aria-label="Menu principal" className="flex h-full flex-col">
      {/* logo: símbolo e nome no tamanho de sempre; a frase em texto, legível. Recolhido, fica só o símbolo */}
      <Link href="/painel" aria-label="PontoNexo · Hoje" className="relative block h-[104px] shrink-0 overflow-hidden">
        <span className={`absolute top-[27px] left-5 flex items-center gap-2 transition-opacity duration-200 ${mini ? 'opacity-0' : 'opacity-100 delay-100'}`} aria-hidden>
          <img src="/brand/pontonexo-simbolo-fundo-escuro.svg" alt="" className="h-[50px] w-auto shrink-0" />
          <span className="block whitespace-nowrap">
            <img src="/brand/pontonexo-logotipo-fundo-escuro.svg" alt="" className="h-[19px] w-auto" />
            <span className="mt-1 block text-[7.5px] leading-[10px] font-semibold text-white/80 uppercase">Jornada registrada. Gestão simplificada.</span>
          </span>
        </span>
        <img
          src="/brand/pontonexo-simbolo-fundo-escuro.svg"
          alt=""
          aria-hidden
          className={`absolute top-[30px] left-4 h-11 w-auto transition-opacity duration-200 ${mini ? 'opacity-100 delay-100' : 'opacity-0'}`}
        />
      </Link>
      {/* só a lista rola; logo e rodapé ficam parados */}
      <div className="menu-rolagem min-h-0 flex-1 overflow-y-auto px-2 pb-3" onScroll={() => setTip(null)}>
        <ul className="space-y-1">{items.map((i) => link(i, mini))}</ul>
      </div>
      {/* rodapé do menu: a linha fica na mesma altura da linha do rodapé da página */}
      <div className="flex h-[49px] shrink-0 items-center border-t border-white/15 px-2">
        <Link
          href="/painel/ajuda"
          onClick={() => setOpen(false)}
          onMouseEnter={mini ? (e) => showTip('Ajuda e explicações', e.currentTarget) : undefined}
          onMouseLeave={mini ? () => setTip(null) : undefined}
          onFocus={mini ? (e) => showTip('Ajuda e explicações', e.currentTarget) : undefined}
          onBlur={mini ? () => setTip(null) : undefined}
          className="flex h-9 w-full items-center gap-3 overflow-hidden rounded-[8px] pr-3 pl-5 text-sm font-semibold text-white/70 hover:bg-marca-2 hover:text-white"
        >
          <CircleHelp size={20} className="shrink-0" aria-hidden />
          <span className={`whitespace-nowrap transition-opacity duration-200 ${mini ? 'opacity-0' : 'opacity-100 delay-100'}`}>Ajuda e explicações</span>
        </Link>
      </div>
    </nav>
  );
  return (
    <div
      className={`h-dvh overflow-hidden print:block print:h-auto print:overflow-visible lg:grid ${collapsed ? 'lg:grid-cols-[76px_1fr]' : 'lg:grid-cols-[264px_1fr]'} ${animar ? 'transition-[grid-template-columns] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none' : ''}`}
    >
      <aside className="sticky top-0 hidden h-screen overflow-hidden bg-marca lg:block print:hidden">
        {nav(collapsed)}
      </aside>
      {collapsed && tip ? (
        <div role="tooltip" className="pointer-events-none fixed z-50 hidden -translate-y-1/2 lg:block" style={{ top: tip.top, left: tip.left }}>
          <span className="absolute top-1/2 -left-1 size-2.5 -translate-y-1/2 rotate-45 bg-card" aria-hidden />
          <span className="relative block rounded-[8px] bg-card px-3 py-2 text-sm font-bold whitespace-nowrap text-marca shadow-flutuante">{tip.label}</span>
        </div>
      ) : null}
      {open ? (
        <div className="fixed inset-0 z-30 lg:hidden">
          <div className="absolute inset-0 bg-marca/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[280px] overflow-hidden bg-marca">
            <button className="absolute top-3 right-3 rounded-[8px] p-1 text-white" onClick={() => setOpen(false)} aria-label="Fechar menu">
              <X size={20} />
            </button>
            {nav(false)}
          </aside>
        </div>
      ) : null}
      {/* a barra superior fica fixa; só o conteúdo rola, com a barra de rolagem abaixo dela */}
      <div className="flex h-dvh min-w-0 flex-col print:block print:h-auto">
        <TopBar onMenu={toggle} collapsed={collapsed} badges={badges.data ?? null} />
        <main ref={mainRef} className="conteudo-rolagem flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-none px-4 pt-5 lg:px-6 print:overflow-visible print:p-0">
          <div className="flex-1">{children}</div>
          <Rodape />
        </main>
      </div>
    </div>
  );
}

export default function PainelLayout({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <Shell>{children}</Shell>
    </SessionProvider>
  );
}
