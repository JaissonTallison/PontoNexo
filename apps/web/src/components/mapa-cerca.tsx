'use client';
import 'leaflet/dist/leaflet.css';
import type { Circle, LeafletMouseEvent, Map as LeafletMap, Marker } from 'leaflet';
import { MapPin, Search } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button, Input } from './ui';

interface Fence {
  lat: string;
  lng: string;
  radiusM: string;
}

const BRASIL: [number, number] = [-15.78, -47.93];
const COR = '#1d3a80';
/** Retângulo do Brasil (oeste, sul, leste, norte) para a busca não trazer endereço de fora. */
const CAIXA_BR = '-74.1,-33.8,-34.7,5.3';

interface Achado {
  lat: number;
  lng: number;
  titulo: string;
  detalhe: string;
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: { name?: string; street?: string; housenumber?: string; district?: string; city?: string; state?: string; postcode?: string };
}

/** Photon (OpenStreetMap) tolera erro de digitação e nome incompleto; o Nominatim fica de reserva. */
async function buscarEndereco(q: string): Promise<Achado[]> {
  try {
    const r = await fetch(`https://photon.komoot.io/api/?limit=5&bbox=${CAIXA_BR}&q=${encodeURIComponent(q)}`);
    if (r.ok) {
      const { features } = (await r.json()) as { features: PhotonFeature[] };
      const lista = features.map((f) => {
        const p = f.properties;
        const rua = p.street ? `${p.street}${p.housenumber ? `, ${p.housenumber}` : ''}` : '';
        const titulo = p.name || rua || 'Local';
        const detalhe = [p.name && rua ? rua : '', p.district, p.city, p.state].filter(Boolean).join(' · ');
        return { lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0], titulo, detalhe };
      });
      if (lista.length > 0) return lista;
    }
  } catch {
    // cai para o Nominatim
  }
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=br&q=${encodeURIComponent(q)}`, { headers: { 'Accept-Language': 'pt-BR' } });
  const list = (await r.json()) as Array<{ lat: string; lon: string; display_name: string }>;
  return list.map((h) => {
    const [titulo, ...resto] = h.display_name.split(', ');
    return { lat: Number(h.lat), lng: Number(h.lon), titulo: titulo ?? h.display_name, detalhe: resto.slice(0, 4).join(' · ') };
  });
}

/**
 * Mapa para escolher a área (cerca) do local: toque no mapa ou arraste o marcador para o centro e
 * ajuste o raio. Os mapas vêm do OpenStreetMap; a busca de endereço usa o Photon, com o Nominatim de reserva
 * (só quando o usuário pesquisa).
 */
export function FenceMap({ value, onChange }: { value: Fence; onChange: (v: Fence) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const circle = useRef<Circle | null>(null);
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  const [query, setQuery] = useState('');
  const [searchMsg, setSearchMsg] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [achados, setAchados] = useState<Achado[]>([]);

  const lat = Number(value.lat);
  const lng = Number(value.lng);
  const radius = Number(value.radiusM) || 100;
  const hasPoint = value.lat !== '' && value.lng !== '' && Number.isFinite(lat) && Number.isFinite(lng);

  // cria o mapa uma vez (o Leaflet só roda no navegador)
  useEffect(() => {
    let cancelled = false;
    void import('leaflet').then((L) => {
      if (cancelled || !box.current || map.current) return;
      const m = L.map(box.current, { center: BRASIL, zoom: 4, scrollWheelZoom: true });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        referrerPolicy: 'strict-origin-when-cross-origin',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      const icon = L.divIcon({ className: 'pn-pino', iconSize: [22, 22], iconAnchor: [11, 11] });
      const mk = L.marker(BRASIL, { draggable: true, icon, keyboard: true, title: 'Centro da área' });
      const c = L.circle(BRASIL, { radius: 100, color: COR, weight: 2, fillColor: COR, fillOpacity: 0.12 });
      const set = (p: { lat: number; lng: number }) => {
        const { value: v, onChange: on } = latest.current;
        on({ ...v, lat: p.lat.toFixed(6), lng: p.lng.toFixed(6) });
      };
      mk.on('dragend', () => set(mk.getLatLng()));
      m.on('click', (e: LeafletMouseEvent) => {
        set(e.latlng);
        // de longe, um toque só escolhe a região: aproxima para o ajuste fino
        if (m.getZoom() < 15) m.setView(e.latlng, Math.min(m.getZoom() + 5, 17));
      });
      // dentro de janela modal o tamanho final só existe depois de aberta
      window.setTimeout(() => m.invalidateSize(), 150);
      map.current = m;
      marker.current = mk;
      circle.current = c;
      const { value: v } = latest.current;
      if (v.lat !== '' && v.lng !== '') {
        const p: [number, number] = [Number(v.lat), Number(v.lng)];
        mk.setLatLng(p).addTo(m);
        c.setLatLng(p).setRadius(Number(v.radiusM) || 100).addTo(m);
        m.fitBounds(c.getBounds(), { padding: [24, 24] });
      }
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // acompanha o que foi digitado ou escolhido
  useEffect(() => {
    const m = map.current;
    if (!m || !marker.current || !circle.current) return;
    if (!hasPoint) return;
    const first = !m.hasLayer(marker.current);
    marker.current.setLatLng([lat, lng]).addTo(m);
    circle.current.setLatLng([lat, lng]).setRadius(radius).addTo(m);
    // na 1ª vez, ou quando o ponto veio de fora do mapa (posição do aparelho, digitado), leva o mapa até ele
    if (first || !m.getBounds().contains([lat, lng])) m.fitBounds(circle.current.getBounds(), { padding: [24, 24], maxZoom: 18 });
  }, [lat, lng, radius, hasPoint]);

  function escolher(a: Achado) {
    setAchados([]);
    onChange({ ...value, lat: a.lat.toFixed(6), lng: a.lng.toFixed(6) });
    map.current?.setView([a.lat, a.lng], 17);
    setSearchMsg(`Marcado: ${a.titulo}${a.detalhe ? ` · ${a.detalhe}` : ''}. Confira o marcador e arraste até a casa se precisar.`);
  }

  async function search(e: FormEvent) {
    e.preventDefault();
    if (query.trim().length < 3) {
      setSearchMsg('Digite pelo menos a rua e a cidade.');
      return;
    }
    setSearching(true);
    setSearchMsg(null);
    setAchados([]);
    try {
      const lista = await buscarEndereco(query.trim());
      if (lista.length === 0) {
        setSearchMsg('Endereço não encontrado. Tente só a rua e a cidade, ou aproxime o mapa e toque na casa.');
      } else if (lista.length === 1 && lista[0]) {
        escolher(lista[0]);
      } else {
        setAchados(lista);
        setSearchMsg('Escolha o endereço certo:');
      }
    } catch {
      setSearchMsg('Não foi possível buscar agora. Aproxime o mapa e toque na casa.');
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="space-y-2">
      <form onSubmit={search} className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Input label="Buscar endereço no mapa" placeholder="Rua, número, bairro e cidade" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <Button type="submit" variant="secondary" busy={searching}>
          <Search size={18} aria-hidden /> Buscar
        </Button>
      </form>
      {searchMsg ? <p className="text-sm text-texto-2" role="status">{searchMsg}</p> : null}
      {achados.length > 0 ? (
        <ul className="divide-y divide-borda overflow-hidden rounded-[8px] border border-borda">
          {achados.map((a) => (
            <li key={`${a.lat},${a.lng}`}>
              <button type="button" onClick={() => escolher(a)} className="flex w-full items-start gap-3 px-3 py-2.5 text-left hover:bg-realce focus-visible:bg-realce focus-visible:outline-none">
                <MapPin size={18} className="mt-0.5 shrink-0 text-texto-3" aria-hidden />
                <span className="min-w-0">
                  <span className="block font-semibold text-texto">{a.titulo}</span>
                  {a.detalhe ? <span className="block text-sm text-texto-2">{a.detalhe}</span> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div ref={box} className="h-72 w-full overflow-hidden rounded-[8px] border border-borda" role="application" aria-label="Mapa: toque para marcar o centro da área" />
      <p className="text-xs text-texto-3">Busque o endereço ou use a rodinha do mouse (ou os botões + e −) para aproximar, e toque na casa. Dá para arrastar o marcador. O círculo mostra onde a marcação conta como dentro do local.</p>
    </div>
  );
}
