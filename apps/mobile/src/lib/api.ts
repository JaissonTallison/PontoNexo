import type { ApiErrorBody } from '@pontonexo/shared';
import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';

/** Erro da API com código estável e campos para o formulário (mesmo formato da web). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
    readonly body: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

/**
 * Endereço da API.
 * - Produção (APK): EXPO_PUBLIC_API_URL, por exemplo https://api.seudominio.com.br/api
 * - Desenvolvimento no Expo Go: o mesmo computador que serve o Metro, na porta da API (5570).
 */
function resolveBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  // APK sem o endereço configurado: melhor falhar claro do que apontar para o próprio celular
  if (!__DEV__) return '';
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host ?? 'localhost'}:5570/api`;
}

export const API_URL = resolveBaseUrl();

const TOKEN_KEY = 'pn_token';
let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export const session = {
  async load() {
    token = await SecureStore.getItemAsync(TOKEN_KEY);
    return token;
  },
  async save(t: string) {
    token = t;
    await SecureStore.setItemAsync(TOKEN_KEY, t);
  },
  async clear() {
    token = null;
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  },
  get hasToken() {
    return Boolean(token);
  },
  /** chamado quando a API responde 401 (sessão vencida ou revogada) */
  onUnauthorized(fn: () => void) {
    onUnauthorized = fn;
  },
};

const TIMEOUT_MS = 20_000;

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (!API_URL) throw new ApiError(-1, 'CONFIG', 'Endereço do servidor não configurado neste aplicativo. Avise o suporte.');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        accept: 'application/json',
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Sem conexão com o servidor. Verifique a internet e tente de novo.');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 204) return undefined as T;
  const type = res.headers.get('content-type') ?? '';
  const data: unknown = type.includes('application/json') ? await res.json() : await res.text();
  if (!res.ok) {
    const e = (typeof data === 'object' && data ? data : {}) as Partial<ApiErrorBody> & Record<string, unknown>;
    if (res.status === 401 && !path.startsWith('/auth/login')) onUnauthorized?.();
    throw new ApiError(res.status, e.code ?? 'HTTP', e.message ?? `Erro ${res.status}`, e.fields ?? {}, e);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => call<T>('GET', path),
  post: <T>(path: string, body: unknown = {}) => call<T>('POST', path, body),
};

/** Baixa um arquivo da API (ex.: PDF) para o cache do celular, com o nome dado. Devolve o endereço local. */
export async function baixarArquivo(path: string, nome: string): Promise<string> {
  if (!API_URL) throw new ApiError(-1, 'CONFIG', 'Endereço do servidor não configurado neste aplicativo. Avise o suporte.');
  try {
    const arquivo = await File.downloadFileAsync(`${API_URL}${path}`, new File(Paths.cache, nome), {
      headers: token ? { authorization: `Bearer ${token}` } : {},
      idempotent: true,
    });
    return arquivo.uri;
  } catch {
    throw new ApiError(0, 'NETWORK', 'Não foi possível baixar o documento. Verifique a internet e tente de novo.');
  }
}

export const errorMessage = (e: unknown) => (e instanceof ApiError ? e.message : 'Não foi possível concluir. Tente de novo.');

/** Primeira mensagem de campo, ou a mensagem geral. */
export const firstFieldError = (e: unknown) => (e instanceof ApiError ? (Object.values(e.fields)[0] ?? e.message) : errorMessage(e));
