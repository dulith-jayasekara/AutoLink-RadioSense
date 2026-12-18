import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { Card, Header, Screen, StatusBadge } from '../../components';
import { neighbours } from '../../data';
import { useTheme } from '../../theme';

export default function NeighboursScreen() {
  const { colors } = useTheme();
  return (
    <Screen>
      <Header title="Neighbours" subtitle="3 nearby AutoLink nodes" />
      <View style={{ paddingHorizontal: 20, gap: 10 }}>
        {neighbours.map((node) => (
          <Card key={node.mac} style={{ padding: 14, opacity: node.active ? 1 : 0.72 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: node.active ? colors.primarySoft : colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="car-sport-outline" size={23} color={node.active ? colors.primary : colors.textMuted} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>{node.name}</Text>
                <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 3 }}>{node.mac}</Text>
              </View>
              <StatusBadge label={node.active ? 'Active' : 'Stale'} tone={node.active ? 'success' : 'warning'} />
            </View>
            <View style={{ flexDirection: 'row', marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
              {[
                ['Distance', node.distance],
                ['RSSI', node.rssi],
                ['SNR', node.snr],
              ].map(([label, value]) => (
                <View key={label} style={{ flex: 1 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 10 }}>{label}</Text>
                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800', marginTop: 3 }}>{value}</Text>
                </View>
              ))}
            </View>
            <View style={{ flexDirection: 'row', marginTop: 10 }}>
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>Speed: <Text style={{ color: colors.text, fontWeight: '700' }}>{node.speed}</Text></Text>
              <Text style={{ color: colors.textMuted, fontSize: 11, marginLeft: 'auto' }}>Heading: <Text style={{ color: colors.text, fontWeight: '700' }}>{node.heading}</Text></Text>
            </View>
          </Card>
        ))}
      </View>
    </Screen>
  );
}
