import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Header, IconButton, Screen } from '../../components';
import { useTheme } from '../../theme';

export default function MapScreen() {
  const { colors } = useTheme();
  const [filters, setFilters] = useState({ hazards: true, nodes: true, route: true });
  return (
    <Screen noScroll>
      <Header title="Live map" subtitle="Frontend route preview" right={<IconButton name="options-outline" onPress={() => {}} />} />
      <View style={{ flex: 1, marginHorizontal: 12, marginBottom: 82, borderRadius: 24, overflow: 'hidden', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}>
        <View style={{ position: 'absolute', left: 18, top: 22, right: 18, flexDirection: 'row', gap: 8 }}>
          {([['hazards', 'Hazards'], ['nodes', 'Nodes'], ['route', 'Route']] as const).map(([key, label]) => (
            <Pressable key={key} onPress={() => setFilters((v) => ({ ...v, [key]: !v[key] }))} style={{ backgroundColor: filters[key] ? colors.primary : colors.surface, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: colors.border }}>
              <Text style={{ color: filters[key] ? '#FFFFFF' : colors.text, fontSize: 11, fontWeight: '800' }}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {[{ l: 42, t: 28, c: 'road' }, { l: 62, t: 43, c: 'road' }, { l: 29, t: 55, c: 'road' }, { l: 78, t: 68, c: 'road' }].map((road, i) => (
          <View key={i} style={{ position: 'absolute', left: `${road.l}%`, top: `${road.t}%`, width: i % 2 ? 130 : 150, height: 8, borderRadius: 4, backgroundColor: colors.mapRoad, transform: [{ rotate: i % 2 ? '-32deg' : '28deg' }] }} />
        ))}
        {filters.nodes ? (
          <>
            <View style={{ position: 'absolute', left: '28%', top: '31%' }}><Ionicons name="radio-outline" size={22} color={colors.primary} /></View>
            <View style={{ position: 'absolute', right: '20%', top: '51%' }}><Ionicons name="radio-outline" size={22} color={colors.primary} /></View>
            <View style={{ position: 'absolute', left: '68%', bottom: '18%' }}><Ionicons name="radio-outline" size={22} color={colors.primary} /></View>
          </>
        ) : null}
        {filters.hazards ? (
          <>
            <View style={{ position: 'absolute', left: '48%', top: '44%' }}><Ionicons name="warning" size={26} color={colors.danger} /></View>
            <View style={{ position: 'absolute', right: '12%', bottom: '31%' }}><Ionicons name="warning" size={22} color={colors.accent} /></View>
          </>
        ) : null}
        <View style={{ position: 'absolute', left: '46%', top: '58%' }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, borderWidth: 4, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center' }} />
        </View>
        <View style={{ position: 'absolute', right: 14, bottom: 18, gap: 8 }}>
          <IconButton name="add" onPress={() => {}} />
          <IconButton name="remove" onPress={() => {}} />
          <IconButton name="locate-outline" onPress={() => {}} />
        </View>
      </View>
    </Screen>
  );
}
