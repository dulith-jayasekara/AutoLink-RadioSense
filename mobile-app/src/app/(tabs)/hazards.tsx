import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Card, Header, Screen, StatusBadge } from '../../components';
import { hazards } from '../../data';
import { useTheme } from '../../theme';

export default function HazardsScreen() {
  const { colors } = useTheme();
  const [tab, setTab] = useState('Received');
  const [query, setQuery] = useState('');
  const tabs = ['Received', 'Sent', 'Pending', 'Relayed'];
  const filtered = useMemo(() => hazards.filter((h) => h.status === tab && `${h.category} ${h.location}`.toLowerCase().includes(query.toLowerCase())), [tab, query]);
  return (
    <Screen>
      <Header title="Hazards" subtitle="Hazard database" />
      <View style={{ paddingHorizontal: 20 }}>
        <View style={{ flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 4 }}>
          {tabs.map((item) => (
            <Pressable key={item} onPress={() => setTab(item)} style={{ flex: 1, height: 38, borderRadius: 12, backgroundColor: tab === item ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: tab === item ? '#FFFFFF' : colors.textMuted, fontSize: 11, fontWeight: '800' }}>{item}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ marginTop: 12, height: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 }}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput value={query} onChangeText={setQuery} placeholder="Search hazard records" placeholderTextColor={colors.textMuted} style={{ flex: 1, marginLeft: 8, color: colors.text }} />
          <Ionicons name="options-outline" size={18} color={colors.textMuted} />
        </View>
      </View>
      <View style={{ paddingHorizontal: 20, marginTop: 14, gap: 10 }}>
        {filtered.length ? filtered.map((hazard) => (
          <Pressable key={hazard.id} onPress={() => router.push({ pathname: '/hazard-details', params: { id: hazard.id } })}>
            <Card style={{ padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: hazard.severity === 'High' ? colors.dangerSoft : hazard.severity === 'Medium' ? colors.warningSoft : colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                  <Ionicons name="warning-outline" size={20} color={hazard.severity === 'High' ? colors.danger : hazard.severity === 'Medium' ? colors.warning : colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>{hazard.category}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 3 }}>{hazard.location} · {hazard.time}</Text>
                </View>
                <StatusBadge label={hazard.severity} tone={hazard.severity === 'High' ? 'danger' : hazard.severity === 'Medium' ? 'warning' : 'neutral'} />
              </View>
              <View style={{ flexDirection: 'row', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                <Text style={{ color: colors.textMuted, fontSize: 11 }}>{hazard.id}</Text>
                <Text style={{ color: colors.textMuted, fontSize: 11, marginLeft: 'auto' }}>Origin: {hazard.origin}</Text>
              </View>
            </Card>
          </Pressable>
        )) : (
          <Card style={{ alignItems: 'center', paddingVertical: 36 }}>
            <Ionicons name="file-tray-outline" size={32} color={colors.textMuted} />
            <Text style={{ color: colors.text, fontWeight: '800', marginTop: 10 }}>No matching records</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>Try another filter or search term</Text>
          </Card>
        )}
      </View>
    </Screen>
  );
}
