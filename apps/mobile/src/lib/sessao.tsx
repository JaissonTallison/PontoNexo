import type { AppLoginView, MeView } from '@pontonexo/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiError, session } from './api';

type Status = 'loading' | 'out' | 'in';

interface SessionValue {
  status: Status;
  me: MeView | null;
  /** motivo para voltar ao login (sessão vencida, acesso de empregador etc.) */
  notice: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
}

const Ctx = createContext<SessionValue | null>(null);

/** Cópia de "quem sou eu" para abrir o app sem internet e marcar o ponto (a marcação vai para a fila). */
const ME_KEY = 'pn_me';

export const EMPLOYER_NOTICE = 'Este aplicativo é do funcionário. O empregador usa o painel no navegador.';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [me, setMe] = useState<MeView | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const signOutLocal = useCallback(async (why: string | null) => {
    await session.clear();
    await AsyncStorage.removeItem(ME_KEY).catch(() => undefined);
    setMe(null);
    setNotice(why);
    setStatus('out');
  }, []);

  /** Carrega "quem sou eu". Só o funcionário usa o aplicativo. */
  const loadMe = useCallback(async () => {
    const m = await api.get<MeView>('/auth/me');
    if (m.active?.role !== 'employee') {
      await api.post('/auth/logout').catch(() => undefined);
      await signOutLocal(EMPLOYER_NOTICE);
      return;
    }
    setMe(m);
    setNotice(null);
    setStatus('in');
    await AsyncStorage.setItem(ME_KEY, JSON.stringify(m)).catch(() => undefined);
  }, [signOutLocal]);

  useEffect(() => {
    session.onUnauthorized(() => void signOutLocal('Sua sessão terminou. Entre de novo.'));
    void (async () => {
      if (!(await session.load())) return setStatus('out');
      try {
        await loadMe();
      } catch (e) {
        // sem internet ao abrir: entra com a cópia guardada, para conseguir marcar o ponto (vai para a fila)
        if (e instanceof ApiError && e.status === 0) {
          const salvo = await AsyncStorage.getItem(ME_KEY).catch(() => null);
          if (salvo) {
            setMe(JSON.parse(salvo) as MeView);
            setStatus('in');
            return;
          }
          setStatus('out');
          setNotice('Sem conexão com o servidor. Verifique a internet e entre de novo.');
        } else await signOutLocal(null);
      }
    })();
  }, [loadMe, signOutLocal]);

  const value = useMemo<SessionValue>(
    () => ({
      status,
      me,
      notice,
      async login(email, password) {
        const r = await api.post<AppLoginView>('/auth/login', { email, password, client: 'app' });
        await session.save(r.token);
        await loadMe();
      },
      async logout() {
        await api.post('/auth/logout').catch(() => undefined);
        await signOutLocal(null);
      },
      reload: loadMe,
    }),
    [status, me, notice, loadMe, signOutLocal],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession fora do SessionProvider');
  return v;
}

/** Sessão garantida (telas depois do login). */
export function useMe(): MeView {
  const { me } = useSession();
  if (!me) throw new Error('useMe sem sessão');
  return me;
}
