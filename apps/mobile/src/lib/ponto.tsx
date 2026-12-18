import type { PunchContextView } from '@pontonexo/shared';
import { createContext, useContext, type ReactNode } from 'react';
import { useResource, type Resource } from './hooks';

const Ctx = createContext<Resource<PunchContextView> | null>(null);

/** Um único carregamento do contexto do ponto, usado pelo cabeçalho (sino) e pela tela de ponto. */
export function PontoProvider({ children }: { children: ReactNode }) {
  const res = useResource<PunchContextView>('/me/punch-context');
  return <Ctx.Provider value={res}>{children}</Ctx.Provider>;
}

export function usePonto(): Resource<PunchContextView> {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePonto fora do PontoProvider');
  return v;
}
