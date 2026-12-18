'use client';
import { createContext, useContext, type ReactNode } from 'react';

const VersaoContext = createContext('');

/** Recebe a versão lida no servidor (package.json), para o navegador não carregar o arquivo inteiro. */
export function VersaoProvider({ versao, children }: { versao: string; children: ReactNode }) {
  return <VersaoContext.Provider value={versao}>{children}</VersaoContext.Provider>;
}

export const useVersao = () => useContext(VersaoContext);
