import { addDays, isoWeekday } from '@pontonexo/shared';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { api } from './api';
import { dataBR, hojeLocal, nomeMes } from './formato';

export interface Periodo {
  from: string;
  to: string;
  /** "Hoje", "Esta semana", "Dezembro de 2026"... */
  rotulo: string;
}

const ultimoDia = (mes: string) => {
  const [y, m] = mes.split('-').map(Number) as [number, number];
  return `${mes}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`;
};

/** Períodos oferecidos para guardar ou enviar, a partir do mês que está na tela. */
export function periodos(tz: string, mesNaTela: string): Periodo[] {
  const hoje = hojeLocal(tz);
  const segunda = addDays(hoje, 1 - isoWeekday(hoje));
  const fimMes = (m: string) => (ultimoDia(m) < hoje ? ultimoDia(m) : hoje);
  return [
    { from: hoje, to: hoje, rotulo: 'Hoje' },
    { from: segunda, to: hoje, rotulo: 'Esta semana' },
    { from: `${mesNaTela}-01`, to: fimMes(mesNaTela), rotulo: nomeMes(mesNaTela) },
  ];
}

export const descreverPeriodo = (p: Periodo) => (p.from === p.to ? dataBR(p.from) : `${dataBR(p.from)} a ${dataBR(p.to)}`);

/** Espelho de ponto do período, montado pelo servidor (mesmo documento do painel do empregador). */
export function buscarEspelho(p: Periodo): Promise<string> {
  return api.get<string>(`/me/timesheet/document?from=${p.from}&to=${p.to}`);
}

const A4 = { width: 595, height: 842 };

/** Gera o PDF no celular com um nome claro (ex.: espelho-ponto-maria-2026-12-01-a-2026-12-17.pdf). */
async function gerarPdf(html: string, p: Periodo, nome: string): Promise<string> {
  const { uri } = await Print.printToFileAsync({ html, ...A4 });
  const slug = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)[0]
    ?.toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const arquivo = `espelho-ponto-${slug || 'funcionario'}-${p.from === p.to ? p.from : `${p.from}-a-${p.to}`}.pdf`;
  const destino = new File(Paths.cache, arquivo);
  if (destino.exists) destino.delete();
  new File(uri).moveSync(destino);
  return destino.uri;
}

/** Abre a lista do Android para enviar o PDF (WhatsApp, e-mail, Drive, Telegram, salvar no aparelho...). */
export async function compartilharEspelho(html: string, p: Periodo, nome: string) {
  const uri = await gerarPdf(html, p, nome);
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `Espelho de ponto · ${descreverPeriodo(p)}`, UTI: 'com.adobe.pdf' });
}

/** Abre a impressão do sistema (impressora Wi-Fi ou "Salvar como PDF"). */
export async function imprimirEspelho(html: string) {
  await Print.printAsync({ html, ...A4 });
}
