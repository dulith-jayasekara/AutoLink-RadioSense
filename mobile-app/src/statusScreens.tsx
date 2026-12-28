import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { Card, Header, Row, Screen, StatusBadge } from './components';
import { useTheme } from './theme';
import { GpsStatusScreen } from './GpsStatusScreen';
import { BatteryStatusScreen } from './BatteryStatusScreen';

export function StatusScreen({ title, kind }: { title: string; kind: 'gps' | 'battery' }) {
  const { colors } = useTheme();
  const gps = [
    ['Latitude', '6.927079'], ['Longitude', '79.861244'], ['Speed', '42 km/h'], ['Heading', 'NE'],
    ['GPS timestamp', '10:44:21'], ['Accuracy', '6.4 m'], ['Last update', '2 seconds'], ['Location permission', 'Granted'],
  ];
  const battery = [
    ['Battery percentage', 'Unavailable'], ['Battery voltage', 'Unavailable'], ['Current consumption', 'Unavailable'],
    ['Charging status', 'Unavailable'], ['Battery health', 'Demo state'],
  ];
  const rows = kind === 'gps' ? gps : battery;
  const icon = kind === 'gps' ? 'navigate-outline' : 'battery-half-outline';
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 16 }}>
        <Pressable onPress={() => router.back()} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }} />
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
        <Card>{rows.map(([label, value]) => <Row key={label} label={label} value={value} />)}</Card>
      </View>
    </Screen>
  );
}
export function StatusScreen(props: { title: string; kind: 'lora' | 'gps' | 'battery' }) {
  if (props.kind === 'gps') return <GpsStatusScreen />;
  if (props.kind === 'battery') return <BatteryStatusScreen />;
  return <SampleStatusScreen {...props} />;
}
