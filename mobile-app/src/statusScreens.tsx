import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { Card, Header, Row, Screen, StatusBadge } from './components';
import { useTheme } from './theme';

export function StatusScreen({ title, kind }: { title: string; kind: 'lora' | 'wifi' | 'gps' | 'battery' }) {
  const { colors } = useTheme();
  const lora = [
    ['Frequency', '433 MHz'], ['Spreading Factor', 'SF7'], ['Bandwidth', '125 kHz'], ['Coding Rate', '4/5'],
    ['Transmission Power', '17 dBm'], ['Sync Word', '0x12'], ['Preamble Length', '8'], ['CRC', 'Enabled'],
  ];
  const wifi = [
    ['ESP32 SSID', 'AutoLink-Kandy'], ['WiFi MAC', 'A4:C1:38:9F:20:E1'], ['Phone IP', '192.168.4.2'],
    ['ESP32 IP', '192.168.4.1'], ['Link speed', '72 Mbps'], ['Signal strength', '-62 dBm'], ['Duration', '00:24:18'],
  ];
  const gps = [
    ['Latitude', '6.927079'], ['Longitude', '79.861244'], ['Speed', '42 km/h'], ['Heading', 'NE'],
    ['GPS timestamp', '10:44:21'], ['Accuracy', '6.4 m'], ['Last update', '2 seconds'], ['Location permission', 'Granted'],
  ];
  const battery = [
    ['Battery percentage', 'Unavailable'], ['Battery voltage', 'Unavailable'], ['Current consumption', 'Unavailable'],
    ['Charging status', 'Unavailable'], ['Battery health', 'Demo state'],
  ];
  const rows = kind === 'lora' ? lora : kind === 'wifi' ? wifi : kind === 'gps' ? gps : battery;
  const icon = kind === 'lora' ? 'radio-outline' : kind === 'wifi' ? 'wifi-outline' : kind === 'gps' ? 'navigate-outline' : 'battery-half-outline';
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 16 }}>
        <Pressable onPress={() => router.back()} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }} />
        {kind === 'wifi' ? <Pressable onPress={() => router.push('/connection')}><Text style={{ color: colors.primary, fontWeight: '800', fontSize: 13 }}>Setup</Text></Pressable> : null}
      </View>
      <Header title={title} subtitle={kind === 'battery' ? 'Representative demo state' : 'Sample display values'} />
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: kind === 'battery' ? colors.warningSoft : colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={icon as any} size={27} color={kind === 'battery' ? colors.warning : colors.primary} />
          </View>
          <View style={{ marginLeft: 14, flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>{kind === 'battery' ? 'Hardware unavailable' : 'Operational'}</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 3 }}>{kind === 'battery' ? 'Awaiting battery integration' : 'Frontend sample status'}</Text>
          </View>
          <StatusBadge label={kind === 'battery' ? 'DEMO' : 'ONLINE'} tone={kind === 'battery' ? 'warning' : 'success'} />
        </Card>
        {kind === 'lora' ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Card style={{ flex: 1, alignItems: 'center' }}><Text style={{ color: colors.textMuted, fontSize: 11 }}>Packets sent</Text><Text style={{ color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 5 }}>1,284</Text></Card>
            <Card style={{ flex: 1, alignItems: 'center' }}><Text style={{ color: colors.textMuted, fontSize: 11 }}>Packets received</Text><Text style={{ color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 5 }}>963</Text></Card>
          </View>
        ) : null}
        {kind === 'lora' ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Card style={{ flex: 1 }}><Text style={{ color: colors.textMuted, fontSize: 11 }}>Last RSSI</Text><Text style={{ color: colors.text, fontWeight: '800', marginTop: 5 }}>-67 dBm</Text></Card>
            <Card style={{ flex: 1 }}><Text style={{ color: colors.textMuted, fontSize: 11 }}>CRC errors</Text><Text style={{ color: colors.text, fontWeight: '800', marginTop: 5 }}>3</Text></Card>
          </View>
        ) : null}
        <Card>{rows.map(([label, value]) => <Row key={label} label={label} value={value} />)}</Card>
      </View>
    </Screen>
  );
}
