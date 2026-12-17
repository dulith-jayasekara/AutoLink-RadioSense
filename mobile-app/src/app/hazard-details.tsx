import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { Card, Header, Row, Screen, StatusBadge } from '../components';
import { hazards } from '../data';
import { useTheme } from '../theme';

export default function HazardDetailsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const hazard = hazards.find((item) => item.id === id) ?? hazards[0];
  const { colors } = useTheme();
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 }}>
        <Pressable onPress={() => router.back()} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="chevron-back" size={26} color={colors.text} /></Pressable>
      </View>
      <Header title="Hazard details" subtitle={hazard.id} />
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}><Text style={{ color: colors.textMuted, fontSize: 11 }}>Category</Text><Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 4 }}>{hazard.category}</Text></View>
            <StatusBadge label={hazard.severity} tone={hazard.severity === 'High' ? 'danger' : hazard.severity === 'Medium' ? 'warning' : 'neutral'} />
          </View>
        </Card>
        <Card>
          <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight:'800', marginBottom: 4 }}>DESCRIPTION</Text>
          <Text style={{ color: colors.text, lineHeight: 21 }}>{hazard.description}</Text>
        </Card>
        <Card>
          <Row label="Location" value={hazard.location} />
          <Row label="Origin node" value={hazard.origin} />
          <Row label="Timestamp" value={hazard.time} />
          <Row label="Status" value={hazard.status} />
        </Card>
        <Card>
          <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight:'800', marginBottom: 10 }}>EVENT HISTORY</Text>
          {['Hazard received', 'Record confirmed', 'Relayed to 3 neighbours'].map((event, i) => (
            <View key={event} style={{ flexDirection: 'row', minHeight: 42 }}>
              <View style={{ alignItems: 'center', width: 22 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i === 0 ? colors.primary : colors.textMuted }} />
                {i < 2 ? <View style={{ width: 1, flex: 1, backgroundColor: colors.border }} /> : null}
              </View>
              <View><Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>{event}</Text><Text style={{ color: colors.textMuted, fontSize: 10, marginTop: 3 }}>{i === 0 ? hazard.time : i === 1 ? '2 min later' : '4 min later'}</Text></View>
            </View>
          ))}
        </Card>
      </View>
    </Screen>
  );
}
