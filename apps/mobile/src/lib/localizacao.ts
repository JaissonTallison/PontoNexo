import { evaluateGeofence, type DevicePosition, type Geofence, type PositionOutcome } from '@pontonexo/shared';
import * as Location from 'expo-location';
import { Platform } from 'react-native';

export interface Captura {
  outcome: PositionOutcome;
  position: DevicePosition | null;
  /** posição vinda de app de localização falsa (Android informa "mock provider") */
  falsa: boolean;
}

/** Tempo máximo esperando o GPS melhorar a precisão. */
const ESPERA_MAX_MS = 15_000;
/** Com precisão de até 10 m não vale a pena esperar mais. */
const PRECISAO_BOA_M = 10;

/**
 * Posição pedida só agora, no toque. Nada é coletado em segundo plano.
 *
 * Usa o GPS do aparelho (funciona sem Wi-Fi e sem internet). Acompanha as leituras por até 15 s e
 * fica com a mais precisa; para antes quando a precisão fica boa ou quando a pessoa já está dentro da área.
 */
export async function capturarPosicao(area: Geofence | null, onPrecisao?: (m: number) => void): Promise<Captura> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return { outcome: 'denied', position: null, falsa: false };
    if (!(await Location.hasServicesEnabledAsync())) {
      // no Android, abre o aviso do sistema para ligar a localização
      if (Platform.OS === 'android') await Location.enableNetworkProviderAsync().catch(() => undefined);
      if (!(await Location.hasServicesEnabledAsync())) return { outcome: 'unavailable', position: null, falsa: false };
    }

    return await new Promise<Captura>((resolve) => {
      let melhor: Location.LocationObject | null = null;
      let assinatura: Location.LocationSubscription | null = null;
      let terminou = false;
      const fim = () => {
        if (terminou) return;
        terminou = true;
        clearTimeout(relogio);
        assinatura?.remove();
        if (!melhor) return resolve({ outcome: 'timeout', position: null, falsa: false });
        resolve({
          outcome: 'ok',
          position: { lat: melhor.coords.latitude, lng: melhor.coords.longitude, accuracyM: melhor.coords.accuracy ?? 9999 },
          falsa: melhor.mocked === true,
        });
      };
      const relogio = setTimeout(fim, ESPERA_MAX_MS);
      Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 }, (p) => {
        const acc = p.coords.accuracy ?? 9999;
        if (!melhor || acc < (melhor.coords.accuracy ?? 9999)) melhor = p;
        onPrecisao?.(Math.round(melhor.coords.accuracy ?? acc));
        const pos = { lat: melhor.coords.latitude, lng: melhor.coords.longitude, accuracyM: melhor.coords.accuracy ?? 9999 };
        if ((melhor.coords.accuracy ?? 9999) <= PRECISAO_BOA_M || (area && evaluateGeofence('ok', pos, area).status === 'inside')) fim();
      })
        .then((s) => {
          assinatura = s;
          if (terminou) s.remove();
        })
        .catch(fim);
    });
  } catch {
    return { outcome: 'unavailable', position: null, falsa: false };
  }
}
