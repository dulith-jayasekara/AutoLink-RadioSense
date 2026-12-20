import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { Card, Header, IconButton, Screen, StatusBadge } from '../../components';
import { useTheme } from '../../theme';

const shortcuts = [
  { title: 'LoRa Status', subtitle: '433 MHz connected', icon: 'radio-outline' as const, route: '/lora', group: 'Device Status' },
  { title: 'WiFi Status', subtitle: 'Node network', icon: 'wifi-outline' as const, route: '/wifi', group: 'Device Status' },
  { title: 'GPS Status', subtitle: 'Location available', icon: 'navigate-outline' as const, route: '/gps', group: 'Device Status' },
  { title: 'Battery Status', subtitle: 'Hardware demo', icon: 'battery-half-outline' as const, route: '/battery', group: 'Device Status' },
  { title: 'Neighbours', subtitle: '3 nearby nodes', icon: 'git-network-outline' as const, route: '/(tabs)/neighbours', group: 'Network Information' },
  { title: 'Hazard Database', subtitle: '12 saved records', icon: 'albums-outline' as const, route: '/(tabs)/hazards', group: 'Network Information' },
  { title: 'Report Hazard', subtitle: 'Create road alert', icon: 'warning-outline' as const, route: '/report-hazard', group: 'Driver Actions', accent: true },
  { title: 'Report SOS', subtitle: 'Emergency alert', icon: 'alert-circle-outline' as const, route: '/report-sos', group: 'Driver Actions', danger: true },
  { title: 'SOS Alerts', subtitle: 'View ongoing requests', icon: 'notifications-outline' as const, route: '/sos-alerts', group: 'Driver Actions' },
];

export default function HomeScreen() {
  const { colors } = useTheme();
  return (
    <Screen>
      <Header
        title="Good morning"
        subtitle="AutoLink RadioSense"
        right={<IconButton name="notifications-outline" badge onPress={() => router.push('/hazards')} />}
      />
      <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
        <Card style={{ backgroundColor: colors.primary, borderColor: colors.primary }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View>
              <Text style={{ color: '#DDEFF5', fontSize: 12, fontWeight: '700' }}>VEHICLE STATUS</Text>
              <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '800', marginTop: 7 }}>Ready to travel</Text>
            </View>
            <StatusBadge label="CONNECTED" tone="success" />
          </View>
          <View style={{ flexDirection: 'row', marginTop: 18, gap: 24 }}>
            <View><Text style={{ color: '#CBE8F0', fontSize: 11 }}>Speed</Text><Text style={{ color: '#FFFFFF', fontWeight: '800', marginTop: 3 }}>42 km/h</Text></View>
            <View><Text style={{ color: '#CBE8F0', fontSize: 11 }}>Heading</Text><Text style={{ color: '#FFFFFF', fontWeight: '800', marginTop: 3 }}>NE</Text></View>
            <View><Text style={{ color: '#CBE8F0', fontSize: 11 }}>Nodes</Text><Text style={{ color: '#FFFFFF', fontWeight: '800', marginTop: 3 }}>3 active</Text></View>
          </View>
        </Card>
      </View>
      {['Device Status', 'Network Information', 'Driver Actions'].map((group) => (
        <View key={group} style={{ paddingHorizontal: 20, marginBottom: 16 }}>
          <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, marginBottom: 10 }}>{group.toUpperCase()}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {shortcuts.filter((item) => item.group === group).map((item) => (
              <Pressable
                key={item.title}
                onPress={() => router.push(item.route as any)}
                style={({ pressed }) => ({
                  width: '48.5%',
                  minHeight: 128,
                  borderRadius: 18,
                  backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
                  borderWidth: 1,
                  borderColor: item.danger ? colors.danger : item.accent ? colors.accent : colors.border,
                  padding: 14,
                })}
              >
                <View style={{
                  width: 38,
                  height: 38,
                  borderRadius: 12,
                  backgroundColor: item.danger ? colors.dangerSoft : item.accent ? colors.warningSoft : colors.primarySoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <Ionicons name={item.icon} size={21} color={item.danger ? colors.danger : item.accent ? colors.accent : colors.primary} />
                </View>
                <Text style={{ color: colors.text, fontWeight: '800', marginTop: 12, fontSize: 14 }}>{item.title}</Text>
                <Text style={{ color: colors.textMuted, marginTop: 3, fontSize: 11 }}>{item.subtitle}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </Screen>
  );
}
