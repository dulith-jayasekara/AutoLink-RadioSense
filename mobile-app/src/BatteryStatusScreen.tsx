import { Ionicons } from '@expo/vector-icons';
import * as Battery from 'expo-battery';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card, Header, Row, Screen, StatusBadge } from './components';
import { useTheme } from './theme';

export function BatteryStatusScreen() {
  const { colors } = useTheme();
  const [level, setLevel] = useState(-1); // 0 to 1, or -1 when unavailable
  const [state, setState] = useState<Battery.BatteryState>(Battery.BatteryState.UNKNOWN);
  const [saver, setSaver] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    const read = async () => {
      try {
        const [l, s, low] = await Promise.all([
          Battery.getBatteryLevelAsync(),
          Battery.getBatteryStateAsync(),
          Battery.isLowPowerModeEnabledAsync(),
        ]);
        if (!active) return;
        setLevel(l);
        setState(s);
        setSaver(low);
      } catch {
        if (active) setLevel(-1);
      }
    };
    read();
    const timer = setInterval(read, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const available = level >= 0;
  const percent = available ? `${Math.round(level * 100)}%` : 'Unavailable';
  const charging =
    state === Battery.BatteryState.CHARGING ? 'Charging'
    : state === Battery.BatteryState.FULL ? 'Full'
    : state === Battery.BatteryState.UNPLUGGED ? 'Not charging'
    : 'Unknown';
  const low = available && level <= 0.2 && state !== Battery.BatteryState.CHARGING;
  const rows = [
    ['Battery percentage', percent],
    ['Charging status', charging],
    ['Battery saver', saver === null ? '-' : saver ? 'On' : 'Off'],
  ];

  return (
    <Screen>
      <View style={{ flexDirection: 'row', paddingRight: 16 }}>
        <Pressable onPress={() => router.back()} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
      </View>
      <Header title="Battery Status" subtitle="This phone's battery" />
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="battery-half-outline" size={27} color={available && !low ? colors.success : colors.warning} />
          <View style={{ marginLeft: 14, flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>{percent}</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 3 }}>{charging}</Text>
          </View>
          <StatusBadge label={!available ? 'N/A' : low ? 'LOW' : 'OK'} tone={available && !low ? 'success' : 'warning'} />
        </Card>
        <Card>{rows.map(([label, value]) => <Row key={label} label={label} value={value} />)}</Card>
      </View>
    </Screen>
  );
}
