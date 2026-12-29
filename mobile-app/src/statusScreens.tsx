import { GpsStatusScreen } from './GpsStatusScreen';
import { BatteryStatusScreen } from './BatteryStatusScreen';

export function StatusScreen({ kind }: { title: string; kind: 'gps' | 'battery' }) {
  return kind === 'gps' ? <GpsStatusScreen /> : <BatteryStatusScreen />;
}
