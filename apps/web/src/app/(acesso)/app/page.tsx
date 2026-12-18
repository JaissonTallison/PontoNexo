'use client';
import { Download, LogOut, Smartphone } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui';
import { api } from '@/lib/api';

/** Link do APK de produção (Android). Sem ele, a tela orienta a pedir o link ao empregador. */
const APK_URL = process.env.NEXT_PUBLIC_APK_URL ?? '';

/**
 * O funcionário marca o ponto pelo aplicativo do celular; a web é só do empregador.
 * Quem entra aqui com acesso de funcionário vê como instalar o aplicativo.
 */
export default function UseOAplicativo() {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  return (
    <div className="space-y-5">
      <Smartphone size={36} className="text-marca" aria-hidden />
      <div>
        <h1 className="text-xl font-bold text-marca">O ponto é pelo aplicativo</h1>
        <p className="mt-1 text-texto-2">Para marcar entrada, pausa, retorno e saída, use o aplicativo PontoNexo no celular. Entre nele com o mesmo e-mail e a mesma senha.</p>
      </div>
      <ol className="list-decimal space-y-2 pl-5 text-texto-2">
        <li>Baixe o aplicativo no celular Android.</li>
        <li>Abra o arquivo baixado e toque em “Instalar”. Se o celular pedir, permita instalar deste lugar.</li>
        <li>Abra o PontoNexo e entre com seu e-mail e senha.</li>
      </ol>
      {APK_URL ? (
        <a href={APK_URL} className="flex h-12 items-center justify-center gap-2 rounded-[8px] bg-marca font-semibold text-white hover:bg-marca-2">
          <Download size={18} aria-hidden /> Baixar o aplicativo
        </a>
      ) : (
        <p className="rounded-[8px] border border-borda bg-fundo p-3 text-sm text-texto-2">Peça ao seu empregador o link para baixar o aplicativo.</p>
      )}
      <Button
        variant="secondary"
        className="w-full"
        busy={leaving}
        onClick={async () => {
          setLeaving(true);
          await api.post('/auth/logout').catch(() => undefined);
          router.replace('/entrar');
        }}
      >
        <LogOut size={18} aria-hidden /> Sair
      </Button>
    </div>
  );
}
