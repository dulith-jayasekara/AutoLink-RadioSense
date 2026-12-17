import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { Card, Header, Row, Screen } from '../../components';
import { useTheme } from '../../theme';

export default function ProfileScreen() {
  const { colors, mode, setMode } = useTheme();
  const links = [
    { label: 'Storage & database', icon: 'server-outline' as const, route: '/storage' },
    { label: 'System diagnostics', icon: 'pulse-outline' as const, route: '/diagnostics' },
    { label: 'Help & instructions', icon: 'help-circle-outline' as const, route: '/help' },
  ];
  return (
    <Screen>
      <Header title="Profile" subtitle="Node and application settings" />
      <View style={{ paddingHorizontal: 20, gap: 16 }}>
        <Card>
          <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.7, marginBottom: 4 }}>NODE INFORMATION</Text>
          <Row icon="hardware-chip-outline" label="MAC address" value="A4:C1:38:9F:20:E1" />
          <Row icon="wifi-outline" label="Node SSID" value="AutoLink-Kandy" />
          <Row icon="information-circle-outline" label="Node role" value="Vehicle node" />
        </Card>
        <Card>
          <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.7, marginBottom: 10 }}>APPEARANCE</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['light', 'dark'] as const).map((item) => (
              <Pressable key={item} onPress={() => setMode(item)} style={{ flex: 1, height: 72, borderRadius: 14, borderWidth: 1, borderColor: mode === item ? colors.primary : colors.border, backgroundColor: mode === item ? colors.primarySoft : colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={item === 'light' ? 'sunny-outline' : 'moon-outline'} size={22} color={mode === item ? colors.primary : colors.textMuted} />
                <Text style={{ color: mode === item ? colors.primary : colors.text, fontSize: 12, fontWeight: '800', marginTop: 5 }}>{item === 'light' ? 'Light Mode' : 'Dark Mode'}</Text>
              </Pressable>
            ))}
          </View>
        </Card>
        <Card>
          <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.7, marginBottom: 4 }}>PREFERENCES</Text>
          <Row icon="speedometer-outline" label="Speed units" value="km/h" />
          <Row icon="navigate-outline" label="Distance units" value="Kilometres" />
          <Row icon="notifications-outline" label="Notifications" value="On" />
        </Card>
        <Card style={{ paddingVertical: 6 }}>
          {links.map((link) => (
            <Pressable key={link.label} onPress={() => router.push(link.route as any)} style={{ height: 52, flexDirection: 'row', alignItems: 'center', borderBottomWidth: link === links[links.length - 1] ? 0 : 1, borderBottomColor: colors.border }}>
              <Ionicons name={link.icon} size={19} color={colors.primary} />
              <Text style={{ flex: 1, color: colors.text, fontSize: 13, fontWeight: '700', marginLeft: 10 }}>{link.label}</Text>
              <Ionicons name="chevron-forward" size={17} color={colors.textMuted} />
            </Pressable>
          ))}
        </Card>
        <View style={{ alignItems: 'center', paddingVertical: 8 }}>
          <Text style={{ color: colors.textMuted, fontSize: 11 }}>AutoLink RadioSense · Version 1.0.0</Text>
        </View>
      </View>
    </Screen>
  );
}
