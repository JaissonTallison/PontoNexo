import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PunchCreateInput } from '@pontonexo/shared';

/**
 * Fila de tentativas de marcação feitas sem internet, guardada no celular.
 * Uma tentativa NÃO é marcação registrada: só vale quando o servidor confirmar.
 * O envio usa o mesmo clientRequestId, então reenviar não duplica.
 */
const KEY = 'pn_tentativas';

export interface PendingAttempt {
  /** Dono da marcação: só é enviada na sessão desse usuário (celular compartilhado). */
  userId: string;
  input: PunchCreateInput;
  createdAt: string;
  lastError: string | null;
}

async function read(): Promise<PendingAttempt[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    // itens antigos sem dono não são enviados por ninguém (ficam visíveis para descartar)
    return raw ? (JSON.parse(raw) as PendingAttempt[]).map((a) => ({ ...a, userId: a.userId ?? '' })) : [];
  } catch {
    return [];
  }
}

async function write(list: PendingAttempt[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(list));
}

export const offlineQueue = {
  list: read,
  async add(a: PendingAttempt) {
    const list = (await read()).filter((x) => x.input.clientRequestId !== a.input.clientRequestId);
    await write([...list, a]);
  },
  async remove(id: string) {
    await write((await read()).filter((x) => x.input.clientRequestId !== id));
  },
};
