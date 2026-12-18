import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { CalendarDays, Clock } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { dataBR } from '@/lib/formato';
import { cor, RAIO, tamanho } from '@/lib/tema';
import { Text } from './ui';

const pad = (n: number) => String(n).padStart(2, '0');

function paraDate(dia: string, hora: string) {
  const [y, m, d] = dia.split('-').map(Number) as [number, number, number];
  const [hh, mm] = (hora || '08:00').split(':').map(Number) as [number, number];
  return new Date(y, m - 1, d, hh, mm);
}

/**
 * Campo de data ou hora que abre o seletor do próprio celular (calendário ou relógio).
 * Valores no formato da API: "AAAA-MM-DD" e "HH:MM".
 */
export function CampoDataHora({ rotulo, modo, valor, dia, onChange, maximo }: { rotulo: string; modo: 'date' | 'time'; valor: string; dia: string; onChange: (v: string) => void; maximo?: string }) {
  const [iosAberto, setIosAberto] = useState(false);
  const atual = modo === 'date' ? paraDate(valor, '12:00') : paraDate(dia, valor);
  const aplicar = (e: DateTimePickerEvent, d?: Date) => {
    setIosAberto(false);
    if (e.type !== 'set' || !d) return;
    onChange(modo === 'date' ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : `${pad(d.getHours())}:${pad(d.getMinutes())}`);
  };
  const abrir = () => {
    if (Platform.OS === 'android') DateTimePickerAndroid.open({ value: atual, mode: modo, is24Hour: true, maximumDate: maximo ? paraDate(maximo, '23:59') : undefined, onChange: aplicar });
    else setIosAberto(true);
  };
  const Icone = modo === 'date' ? CalendarDays : Clock;
  return (
    <View style={{ gap: 6 }}>
      <Text peso="semi" style={{ color: cor.texto2, fontSize: tamanho.sm }}>
        {rotulo}
      </Text>
      <Pressable onPress={abrir} accessibilityRole="button" accessibilityLabel={`${rotulo}: ${valor ? (modo === 'date' ? dataBR(valor) : valor) : 'escolher'}`} style={{ minHeight: 52, borderWidth: 1, borderColor: cor.borda, borderRadius: RAIO, backgroundColor: cor.fundo, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text peso="semi" style={{ fontSize: 16, color: valor ? cor.texto : cor.texto3 }}>
          {valor ? (modo === 'date' ? dataBR(valor) : valor) : modo === 'date' ? 'Escolher o dia' : 'Escolher a hora'}
        </Text>
        <Icone size={20} color={cor.marca} />
      </Pressable>
      {iosAberto ? <DateTimePicker value={atual} mode={modo} is24Hour display="spinner" maximumDate={maximo ? paraDate(maximo, '23:59') : undefined} onChange={aplicar} /> : null}
    </View>
  );
}
