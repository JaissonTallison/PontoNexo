import NetInfo from '@react-native-community/netinfo';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from './api';

export interface Resource<T> {
  data: T | null;
  error: ApiError | null;
  loading: boolean;
  reload: () => void;
}

/** Busca com carregamento, erro e recarga. Recarrega ao voltar para a tela. `path` nulo não busca. */
export function useResource<T>(path: string | null): Resource<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const current = useRef(path);
  useEffect(() => {
    current.current = path;
  }, [path]);

  const load = useCallback(() => {
    if (!path) return;
    setLoading(true);
    api
      .get<T>(path)
      .then((d) => {
        if (current.current === path) {
          setData(d);
          setError(null);
        }
      })
      .catch((e: unknown) => {
        if (current.current === path) setError(e instanceof ApiError ? e : new ApiError(0, 'UNKNOWN', 'Erro inesperado.'));
      })
      .finally(() => {
        if (current.current === path) setLoading(false);
      });
  }, [path]);

  useFocusEffect(load);
  return { data, error, loading, reload: load };
}

/** Relógio pela hora do servidor (a hora oficial do ponto), atualizado a cada segundo. */
export function useServerClock(serverTimeIso: string | null) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const offset = serverTimeIso ? new Date(serverTimeIso).getTime() - Date.now() : 0;
    const tick = () => setNow(new Date(Date.now() + offset));
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [serverTimeIso]);
  return now;
}

export function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => NetInfo.addEventListener((s) => setOnline(s.isConnected !== false && s.isInternetReachable !== false)), []);
  return online;
}
