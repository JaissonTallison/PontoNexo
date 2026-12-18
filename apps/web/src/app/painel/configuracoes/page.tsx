'use client';
import { Check, Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSession } from '@/components/session';
import { Button, Card, Input, Notice, PageHeader, Select } from '@/components/ui';
import { SECAO } from '@/components/secoes';
import { api, ApiError } from '@/lib/api';
import { useResource } from '@/lib/hooks';

interface Employer { displayName: string; legalName: string; documentMasked: string; timezone: string; addressLine: string | null; city: string | null; state: string | null }
const FUSOS = ['America/Sao_Paulo', 'America/Bahia', 'America/Fortaleza', 'America/Recife', 'America/Belem', 'America/Manaus', 'America/Cuiaba', 'America/Campo_Grande', 'America/Porto_Velho', 'America/Boa_Vista', 'America/Rio_Branco', 'America/Noronha'];

/** Dados da casa: o que sai nos comprovantes e no espelho. Só o empregador administra; não há outros usuários no painel. */
export default function Configuracoes() {
  const { reload: reloadMe } = useSession();
  const emp = useResource<Employer>('/employer');
  const [f, setF] = useState<Employer | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (emp.data) setF(emp.data);
  }, [emp.data]);

  async function save() {
    if (!f) return;
    setFields({});
    setMsg(null);
    setBusy(true);
    try {
      await api.put('/employer', { displayName: f.displayName, legalName: f.legalName, timezone: f.timezone, addressLine: f.addressLine || null, city: f.city || null, state: f.state || null });
      setMsg({ tone: 'ok', text: 'Dados salvos.' });
      emp.reload();
      reloadMe();
    } catch (e) {
      if (e instanceof ApiError) setFields(e.fields);
      setMsg({ tone: 'error', text: e instanceof ApiError ? e.message : 'Não foi possível salvar.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader {...SECAO.configuracoes} title="Dados da casa" back={{ href: '/painel', label: 'Início' }} />
      {msg ? (
        <div className="mb-3">
          <Notice tone={msg.tone}>{msg.text}</Notice>
        </div>
      ) : null}
      {f ? (
        <Card title="Dados do empregador">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Nome da casa" value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value })} error={fields.displayName} />
            <Input label="Nome do empregador" value={f.legalName} onChange={(e) => setF({ ...f, legalName: e.target.value })} error={fields.legalName} />
            <Input label="CPF" value={f.documentMasked} disabled hint="Identifica o empregador nos comprovantes; não é editável." />
            <Select label="Fuso horário" value={f.timezone} onChange={(e) => setF({ ...f, timezone: e.target.value })}>
              {FUSOS.map((z) => (
                <option key={z} value={z}>
                  {z.replace('America/', '').replace('_', ' ')}
                </option>
              ))}
            </Select>
            <Input label="Endereço" value={f.addressLine ?? ''} onChange={(e) => setF({ ...f, addressLine: e.target.value })} />
            <div className="grid grid-cols-[1fr_80px] gap-2">
              <Input label="Cidade" value={f.city ?? ''} onChange={(e) => setF({ ...f, city: e.target.value })} />
              <Input label="UF" maxLength={2} value={f.state ?? ''} onChange={(e) => setF({ ...f, state: e.target.value.toUpperCase() })} error={fields.state} />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={save} busy={busy}>
              <Check size={18} aria-hidden /> Salvar
            </Button>
            <a href="/api/exports/employer.json" className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-borda-forte px-4 font-semibold text-marca hover:bg-realce">
              <Download size={18} aria-hidden /> Baixar todos os dados
            </a>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
