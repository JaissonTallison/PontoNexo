'use client';
import { Check, LocateFixed, Lock, MapPinPlus, Power, ShieldCheck, Target } from 'lucide-react';
import { DEFAULT_GEOFENCE_RADIUS_M, formatDateBR, MAX_GEOFENCE_RADIUS_M, MIN_GEOFENCE_RADIUS_M, LOCATION_KIND_LABEL, LOCATION_KINDS, type LocationKind } from '@pontonexo/shared';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { useSession } from '@/components/session';
import { Button, Card, DataTable, Dialog, Empty, ErrorState, Input, Loading, Notice, PageHeader, Select, Tone, useConfirm } from '@/components/ui';
import { SECAO } from '@/components/secoes';
import { api, ApiError } from '@/lib/api';
import { hojeLocal } from '@/lib/formato';
import { useResource } from '@/lib/hooks';

const FenceMap = dynamic(() => import('@/components/mapa-cerca').then((m) => m.FenceMap), { ssr: false, loading: () => <div className="h-72 rounded-[8px] border border-borda bg-realce" /> });

interface Loc {
  id: string;
  name: string;
  kind: LocationKind;
  addressLine: string | null;
  active: boolean;
  geofence: { lat: number; lng: number; radiusM: number; validFrom: string } | null;
  authorizedEmployees: number;
}

interface EmployerRule {
  requirePresence: boolean;
}

/** Regra do empregador: ponto só dentro da área de um local, ou fora com justificativa. */
function PunchRule() {
  const { can } = useSession();
  const { data, reload } = useResource<EmployerRule>('/employer');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const confirm = useConfirm();
  if (!data) return null;
  const editable = can('employer.write');
  const choose = async (requirePresence: boolean) => {
    if (requirePresence === data.requirePresence) return;
    if (requirePresence) {
      const ok = await confirm.ask({
        title: 'Aceitar o ponto só dentro da área?',
        confirmLabel: 'Restringir mesmo assim',
        danger: true,
        message: (
          <div className="space-y-2 text-sm">
            <p>Fora da área, o app recusa a marcação. Se o funcionário trabalhou fora (compras, levar criança à escola, viagem, GPS fraco dentro de casa), esse horário fica sem registro até um pedido de ajuste ser aprovado.</p>
            <p>A lei exige o registro fiel da jornada (LC 150/2015, art. 12). Um ponto que impede marcar o horário real pode ser questionado numa ação trabalhista. Na dúvida, prefira &quot;Também fora, com justificativa&quot; e revise as ocorrências.</p>
          </div>
        ),
      });
      if (!ok) return;
    }
    setBusy(true);
    setErro(null);
    try {
      await api.put('/employer/punch-rule', { requirePresence });
      reload();
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível salvar.');
    } finally {
      setBusy(false);
    }
  };
  const options = [
    {
      value: false,
      title: 'Também fora, com justificativa',
      tag: 'Recomendado',
      icon: ShieldCheck,
      hint: 'O app aceita a marcação fora da área, mas o funcionário explica o motivo e você revisa em Para decidir. Nenhum horário trabalhado fica sem registro.',
      // verde: a opção segura
      cor: { on: 'border-acao bg-acao-suave', tag: 'text-acao', icon: 'text-acao', radio: 'accent-[var(--color-acao)]' },
    },
    {
      value: true,
      title: 'Só dentro da área do local',
      tag: 'Tem risco jurídico',
      icon: Lock,
      hint: 'O app só deixa marcar perto do local, dentro do raio que você definir. Fora disso, o funcionário pede ajuste em Pedidos. Leia o aviso antes de ativar.',
      // laranja: pede atenção
      cor: { on: 'border-atencao bg-atencao-suave', tag: 'text-atencao', icon: 'text-atencao', radio: 'accent-[var(--color-atencao)]' },
    },
  ];
  return (
    <Card title="Onde o funcionário pode marcar o ponto" className="mb-4">
      <fieldset className="grid gap-3 md:grid-cols-2" disabled={!editable || busy}>
        <legend className="sr-only">Regra para marcar o ponto</legend>
        {options.map((o) => {
          const on = data.requirePresence === o.value;
          return (
            <label
              key={String(o.value)}
              className={`flex cursor-pointer items-start gap-3 rounded-[8px] border-2 px-4 py-4 transition-colors ${on ? o.cor.on : 'border-borda bg-card hover:border-borda-forte hover:bg-realce'}`}
            >
              <input type="radio" name="regra-ponto" className={`mt-1 size-4 shrink-0 ${o.cor.radio}`} checked={on} onChange={() => void choose(o.value)} />
              <span className="min-w-0 flex-1">
                <span className="flex items-start justify-between gap-3">
                  <span>
                    <span className="block font-bold text-texto">{o.title}</span>
                    <span className={`block text-sm font-semibold ${o.cor.tag}`}>{o.tag}</span>
                  </span>
                  <o.icon size={22} className={`shrink-0 ${on ? o.cor.icon : 'text-texto-3'}`} aria-hidden />
                </span>
                <span className="mt-2 block text-sm text-texto-2">{o.hint}</span>
                {on ? <span className={`mt-2 block text-xs font-semibold ${o.cor.tag}`}>Regra em uso</span> : null}
              </span>
            </label>
          );
        })}
      </fieldset>
      <p className="mt-3 text-xs text-texto-3">A localização é conferida pelo GPS do celular no momento do toque, com ou sem Wi-Fi. Nada é coletado em segundo plano.</p>
      {erro ? <div className="mt-3"><Notice tone="error">{erro}</Notice></div> : null}
      {confirm.dialog}
    </Card>
  );
}

function FenceFields({ v, onChange, fields }: { v: { lat: string; lng: string; radiusM: string }; onChange: (v: { lat: string; lng: string; radiusM: string }) => void; fields: Record<string, string> }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [procurando, setProcurando] = useState(false);

  function usarPosicao() {
    if (!('geolocation' in navigator)) {
      setMsg('Este navegador não informa a posição. Busque o endereço acima ou toque no mapa.');
      return;
    }
    if (!window.isSecureContext) {
      setMsg('O navegador só informa a posição em endereço seguro (https). Busque o endereço acima ou toque no mapa.');
      return;
    }
    setProcurando(true);
    setMsg(null);
    const achou = (p: GeolocationPosition) => {
      setProcurando(false);
      onChange({ ...v, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) });
      setMsg(`Posição capturada com precisão de ${Math.round(p.coords.accuracy)} m. Confira no mapa se o marcador está na casa e arraste se precisar.`);
    };
    const falhou = (err: GeolocationPositionError) => {
      setProcurando(false);
      setMsg(
        err.code === err.PERMISSION_DENIED
          ? 'A localização está bloqueada para este site no navegador. Para liberar: clique no ícone à esquerda do endereço do site, em Localização escolha Permitir e recarregue a página. Ou busque o endereço acima.'
          : 'Este aparelho não informou a posição. Computador costuma não ter GPS; no celular, confira se a localização está ligada. Busque o endereço acima ou toque no mapa, que dá o mesmo resultado.',
      );
    };
    // 1ª tentativa com GPS; se não vier, tenta de novo aceitando a posição por Wi-Fi ou rede (menos precisa)
    navigator.geolocation.getCurrentPosition(achou, (err) => {
      if (err.code === err.PERMISSION_DENIED) return falhou(err);
      navigator.geolocation.getCurrentPosition(achou, falhou, { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
    }, { enableHighAccuracy: true, timeout: 10000 });
  }

  return (
    <div className="space-y-3">
      <FenceMap value={v} onChange={onChange} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Input label="Latitude" inputMode="decimal" value={v.lat} onChange={(e) => onChange({ ...v, lat: e.target.value })} error={fields['geofence.lat'] ?? fields.lat} />
        <Input label="Longitude" inputMode="decimal" value={v.lng} onChange={(e) => onChange({ ...v, lng: e.target.value })} error={fields['geofence.lng'] ?? fields.lng} />
        <Input label="Raio em metros" type="number" min={MIN_GEOFENCE_RADIUS_M} max={MAX_GEOFENCE_RADIUS_M} value={v.radiusM} onChange={(e) => onChange({ ...v, radiusM: e.target.value })} error={fields['geofence.radiusM'] ?? fields.radiusM} />
      </div>
      <Button variant="secondary" size="sm" busy={procurando} onClick={usarPosicao}>
        <LocateFixed size={18} aria-hidden /> {procurando ? 'Procurando a posição…' : 'Usar a posição deste aparelho'}
      </Button>
      {msg ? <p className="text-sm text-texto-2">{msg}</p> : null}
      <p className="text-xs text-texto-3">
        Distância máxima do centro para marcar, de {MIN_GEOFENCE_RADIUS_M} a {MAX_GEOFENCE_RADIUS_M} m. O GPS do celular tem margem de erro de alguns metros, que o
        sistema desconta: com raio de 3 m, quem está na porta de casa consegue marcar. Para uma casa, 20 a 50 m costuma funcionar bem.
      </p>
    </div>
  );
}

export default function Locais() {
  const { me, can } = useSession();
  const tz = me.timezone;
  const { data, error, loading, reload } = useResource<Loc[]>('/locations');
  const [creating, setCreating] = useState(false);
  const [fenceFor, setFenceFor] = useState<Loc | null>(null);
  const [f, setF] = useState({ name: '', kind: 'residence' as LocationKind, addressLine: '' });
  const [fence, setFence] = useState({ lat: '', lng: '', radiusM: String(DEFAULT_GEOFENCE_RADIUS_M) });
  const [validFrom, setValidFrom] = useState(hojeLocal(tz));
  const [fields, setFields] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    setFields({});
    setMsg(null);
    try {
      await fn();
      setMsg({ tone: 'ok', text: ok });
      setCreating(false);
      setFenceFor(null);
      reload();
    } catch (e) {
      if (e instanceof ApiError) setFields(e.fields);
      setMsg({ tone: 'error', text: e instanceof ApiError ? e.message : 'Não foi possível salvar.' });
    } finally {
      setBusy(false);
    }
  }
  const fencePayload = () => ({ lat: Number(fence.lat), lng: Number(fence.lng), radiusM: Number(fence.radiusM) });

  return (
    <div>
      <PageHeader {...SECAO.locais}
        title="Casa e locais"
        actions={
          can('locations.write') ? (
            <Button
              onClick={() => {
                setF({ name: '', kind: 'residence', addressLine: '' });
                setFence({ lat: '', lng: '', radiusM: String(DEFAULT_GEOFENCE_RADIUS_M) });
                setCreating(true);
              }}
            >
              <MapPinPlus size={18} aria-hidden /> Novo local
            </Button>
          ) : null
        }
      />
      {msg ? <div className="mb-3"><Notice tone={msg.tone}>{msg.text}</Notice></div> : null}
      <PunchRule />
      <Card title="Locais e áreas">
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : (
          <DataTable
            pageSize={10}
            rows={data ?? []}
            rowKey={(r) => r.id}
            empty={<Empty title="Nenhum local cadastrado" description="Cadastre a residência e os locais externos autorizados, cada um com sua cerca virtual." />}
            columns={[
              { key: 'nome', header: 'Local', cell: (r) => <span className={`font-semibold ${r.active ? '' : 'text-texto-3'}`}>{r.name}</span> },
              { key: 'tipo', header: 'Tipo', cell: (r) => LOCATION_KIND_LABEL[r.kind] },
              {
                key: 'cerca',
                header: 'Área para marcar',
                cell: (r) => (r.geofence ? <span className="tabular">até {r.geofence.radiusM} m · desde {formatDateBR(r.geofence.validFrom)}</span> : <Tone tone="muted">{r.kind === 'travel' ? 'Não se aplica' : 'Sem cerca vigente'}</Tone>),
              },
              { key: 'func', header: 'Funcionários autorizados', cell: (r) => <span className="tabular">{r.authorizedEmployees}</span> },
              { key: 'sit', header: 'Situação', cell: (r) => (r.active ? <Tone tone="ok">Ativo</Tone> : <Tone tone="error">Inativo</Tone>) },
              {
                key: 'acoes',
                header: '',
                cell: (r) =>
                  can('locations.write') ? (
                    <span className="flex flex-wrap justify-end gap-1">
                      {r.kind !== 'travel' ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setFence({ lat: String(r.geofence?.lat ?? ''), lng: String(r.geofence?.lng ?? ''), radiusM: String(r.geofence?.radiusM ?? DEFAULT_GEOFENCE_RADIUS_M) });
                            setValidFrom(hojeLocal(tz));
                            setFenceFor(r);
                          }}
                        >
                          <Target size={18} aria-hidden /> Ajustar área
                        </Button>
                      ) : null}
                      <Button size="sm" variant={r.active ? 'ghostDanger' : 'ghostOk'} onClick={() => run(() => api.put(`/locations/${r.id}`, { name: r.name, addressLine: r.addressLine, active: !r.active }), r.active ? 'Local desativado.' : 'Local reativado.')}>
                        <Power size={18} aria-hidden /> {r.active ? 'Desativar' : 'Reativar'}
                      </Button>
                    </span>
                  ) : null,
              },
            ]}
          />
        )}
      </Card>

      <Dialog open={creating} title="Novo local" onClose={() => setCreating(false)} footer={<Button busy={busy} onClick={() => run(() => api.post('/locations', { ...f, addressLine: f.addressLine || null, geofence: f.kind === 'travel' ? null : fencePayload() }), 'Local cadastrado.')}><Check size={18} aria-hidden /> Salvar local</Button>}>
        <div className="space-y-3">
          <Input label="Nome" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} error={fields.name} />
          <Select label="Tipo" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as LocationKind })}>
            {LOCATION_KINDS.map((k) => (
              <option key={k} value={k}>
                {LOCATION_KIND_LABEL[k]}
              </option>
            ))}
          </Select>
          <Input label="Endereço (opcional)" value={f.addressLine} onChange={(e) => setF({ ...f, addressLine: e.target.value })} />
          {f.kind !== 'travel' ? <FenceFields v={fence} onChange={setFence} fields={fields} /> : <p className="text-sm text-texto-3">Acompanhamento em viagem não tem cerca: a marcação registra a posição informada, sem comparar com raio.</p>}
          {msg?.tone === 'error' ? <Notice tone="error">{msg.text}</Notice> : null}
        </div>
      </Dialog>

      <Dialog open={fenceFor !== null} title={`Área de ${fenceFor?.name ?? ''}`} onClose={() => setFenceFor(null)} footer={<Button busy={busy} onClick={() => fenceFor && run(() => api.post(`/locations/${fenceFor.id}/geofences`, { ...fencePayload(), validFrom }), 'Área ajustada. Marcações antigas continuam com a área que valia na época.')}><Check size={18} aria-hidden /> Salvar área</Button>}>
        <div className="space-y-3">
          <FenceFields v={fence} onChange={setFence} fields={fields} />
          <Input label="Vale a partir de" type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} />
          {msg?.tone === 'error' ? <Notice tone="error">{msg.text}</Notice> : null}
        </div>
      </Dialog>
    </div>
  );
}
