import { formatDuration, formatLocalDateTime, formatLocalTime, type PunchType } from '@pontonexo/shared';

export const hora = (iso: string | null | undefined, tz: string, segundos = false) => (iso ? formatLocalTime(iso, tz, segundos) : '—');
export const dataHora = (iso: string | null | undefined, tz: string) => (iso ? formatLocalDateTime(iso, tz) : '—');

/** "7h57" / "0h33" */
export const hm = (s: number) => formatDuration(s).replace('min', '').replace('h ', 'h');

export const NOME_MARCACAO: Record<PunchType, string> = { clock_in: 'Entrada', break_start: 'Pausa', break_end: 'Retorno', clock_out: 'Saída' };

export function hojeLocal(tz: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
}

export function mesAtual(tz: string) {
  return hojeLocal(tz).slice(0, 7);
}

export function mesVizinho(m: string, delta: number) {
  const [y, mo] = m.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, mo - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function nomeMes(m: string) {
  const [y, mo] = m.split('-').map(Number) as [number, number];
  const nome = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(y, mo - 1, 1)));
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} de ${y}`;
}

/** "17/12/2026" a partir de "2026-12-17" */
export const dataBR = (iso: string) => iso.split('-').reverse().join('/');

export function iniciais(nome: string) {
  const partes = nome.replace(/\(.*?\)/g, '').trim().split(/\s+/);
  return `${partes[0]?.[0] ?? ''}${partes.length > 1 ? (partes[partes.length - 1]?.[0] ?? '') : ''}`.toUpperCase();
}
