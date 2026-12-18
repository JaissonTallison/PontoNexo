'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useSession } from '@/components/session';

const ABAS = [
  { href: '/painel/locais', label: 'Casa e regra do ponto', perm: 'employees.read' },
  { href: '/painel/escalas', label: 'Horários e feriados', perm: 'employees.read' },
  { href: '/painel/configuracoes', label: 'Dados da casa', perm: 'settings.manage' },
  { href: '/painel/privacidade', label: 'Privacidade (LGPD)', perm: 'privacy.manage' },
  { href: '/painel/conta', label: 'Minha conta', perm: 'employer.read' },
] as const;

/** Configurações em abas: tudo o que se ajusta uma vez e raramente muda. */
export default function ConfigLayout({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { can } = useSession();
  return (
    <div>
      <nav aria-label="Configurações" className="sem-barra -mx-4 mb-5 overflow-x-auto border-b border-borda px-4 lg:-mx-6 lg:px-6 print:hidden">
        <ul className="flex min-w-max gap-1">
          {ABAS.filter((a) => can(a.perm)).map((a) => {
            const on = path.startsWith(a.href);
            return (
              <li key={a.href}>
                <Link
                  href={a.href}
                  aria-current={on ? 'page' : undefined}
                  className={`-mb-px inline-flex h-11 items-center border-b-[3px] px-3 text-sm font-semibold whitespace-nowrap ${on ? 'border-marcador text-marca' : 'border-transparent text-texto-2 hover:text-marca'}`}
                >
                  {a.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {children}
    </div>
  );
}
