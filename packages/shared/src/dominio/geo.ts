import type { GeoStatus, PositionOutcome } from './tipos.js';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface DevicePosition extends LatLng {
  /** Raio de incerteza informado pelo aparelho, em metros. */
  accuracyM: number;
}

export interface Geofence extends LatLng {
  radiusM: number;
}

const EARTH_RADIUS_M = 6_371_008.8;

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Distância em metros pela fórmula de Haversine (suficiente para raios de dezenas a milhares de metros). */
export function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export interface GeofenceEvaluation {
  status: GeoStatus;
  distanceM: number | null;
}

/** Precisão acima disso não serve para afirmar presença: o app pede para tentar de novo. */
export const MAX_USABLE_ACCURACY_M = 50;

/**
 * Avalia a posição contra a área (cerca) do local. A posição é um indício, não prova de presença.
 *
 * O GPS do celular informa um ponto e uma margem de erro (precisão). Uma pessoa parada na porta
 * pode aparecer a 8 m com precisão de ±10 m. Por isso:
 * - Precisão de até 50 m: está dentro quando a distância, descontada a margem, cabe no raio.
 *   Assim um raio pequeno (2 ou 3 m) continua possível de cumprir.
 * - Precisão pior que 50 m: só afirma "fora" quando nem a margem alcança o raio; senão, "sinal fraco".
 */
export function evaluateGeofence(
  outcome: PositionOutcome,
  position: DevicePosition | null,
  fence: Geofence | null,
): GeofenceEvaluation {
  if (outcome === 'denied') return { status: 'denied', distanceM: null };
  if (outcome !== 'ok' || !position) return { status: 'unavailable', distanceM: null };
  if (!fence) return { status: 'no_geofence', distanceM: null };

  const distanceM = Math.round(haversineMeters(position, fence));
  const margin = Math.max(0, position.accuracyM);
  if (margin > MAX_USABLE_ACCURACY_M) {
    return { status: distanceM - margin > fence.radiusM ? 'outside' : 'low_accuracy', distanceM };
  }
  return { status: distanceM - margin <= fence.radiusM ? 'inside' : 'outside', distanceM };
}

/** Situações que impedem a marcação quando o empregador exige presença no local. */
export const PRESENCE_BLOCKING: ReadonlySet<GeoStatus> = new Set<GeoStatus>(['outside', 'low_accuracy', 'unavailable', 'denied']);

/** Texto para o funcionário quando a marcação é impedida pela regra de presença. */
export function presenceBlockMessage(status: GeoStatus, ctx: { locationName: string; radiusM: number; distanceM: number | null }): string {
  switch (status) {
    case 'outside':
      return `Você está a ${ctx.distanceM ?? '?'} m de "${ctx.locationName}". Seu empregador definiu que o ponto só pode ser marcado a até ${ctx.radiusM} m do local.`;
    case 'low_accuracy':
      return 'O GPS ainda não achou sua posição com precisão. Vá para perto de uma janela ou de uma área aberta e tente de novo.';
    case 'denied':
      return 'Para marcar o ponto, permita que o PontoNexo veja sua localização.';
    default:
      return 'Não conseguimos sua localização. Ligue a localização do celular e tente de novo.';
  }
}

export const DEFAULT_GEOFENCE_RADIUS_M = 30;
export const MIN_GEOFENCE_RADIUS_M = 2;
export const MAX_GEOFENCE_RADIUS_M = 5000;
