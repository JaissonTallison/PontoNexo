import { redirect } from 'next/navigation';

/** Endereço antigo: agora faz parte de "Para decidir". */
export default function Page() {
  redirect('/painel/revisar?aba=ocorrencias');
}
