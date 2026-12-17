import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { Card, Header, PrimaryButton, Screen } from '../components';
import { useTheme } from '../theme';

export default function ReportHazardScreen() {
  const { colors } = useTheme();
  const [category, setCategory] = useState('Road obstruction');
  const [severity, setSeverity] = useState('Medium');
  const categories = ['Road obstruction', 'Accident', 'Heavy rainfall', 'Slippery road'];
  const severities = ['Low', 'Medium', 'High'];
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 }}>
        <Pressable onPress={() => router.back()} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close" size= {24} color={colors.text} /></Pressable>
      </View>
      <Header title="Report hazard" subtitle="Local frontend preview" />
      <View style={{ paddingHorizontal: 20, gap: 14 }}>
        <Card>
          <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight:'800', marginBottom: 10 }}>HAZARD CATEGORY</Text>
          <View style={{ gap: 8 }}>
            {categories.map((item) => (
              <Pressable key={item} onPress={() => setCategory(item)} style={{ height: 44, borderRadius: 12, borderWidth: 1, borderColor: category === item ? colors.primary : colors.border, backgroundColor: category === item ? colors.primarySoft : colors.surfaceAlt, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ flex: 1, color: colors.text, fontSize: 13, fontWeight: '700' }}>{item}</Text>
                {category === item ? <Ionicons name="checkmark-circle" size={19} color={colors.primary} /> : null}
              </Pressable>
            ))}
          </View>
        </Card>
        <Card>
          <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight:'800', marginBottom: 10 }}>SEVERITY</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {severities.map((item) => (
              <Pressable key={item} onPress={() => setSeverity(item)} style={{ flex: 1, height: 42, borderRadius: 12, backgroundColor: severity === item ? colors.primary : colors.surfaceAlt, borderWidth: 1, borderColor: severity === item ? colors.primary : colors.border, alignItems:'center', justifyContent:'center' }}>
                <Text style={{ color: severity === item ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '800' }}>{item}</Text>
              </Pressable>
            ))}
          </View>
        </Card>
        <Card>
          <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight:'800', marginBottom: 8 }}>DESCRIPTION · OPTIONAL</Text>
          <TextInput placeholder="Add useful details..." placeholderTextColor={colors.textMuted} multiline style={{ minHeight: 72, color: colors.text, textAlignVertical: 'top' }} />
        </Card>
        <Card style={{ flexDirection:'row', alignItems:'center' }}>
          <Ionicons name="location-outline" size={20} color={colors.primary} />
          <View style={{ marginLeft: 10 }}><Text style={{ color: colors.textMuted, fontSize: 10 }}>LOCATION PREVIEW</Text><Text style={{ color: colors.text, fontSize: 13, fontWeight:'700', marginTop:3 }}>6.927079, 79.861244 · 2 seconds ago</Text></View>
        </Card>
        <PrimaryButton title="Submit hazard report" onPress={() => Alert.alert('Hazard report preview', 'This frontend demo did not transmit any alert.')} />
      </View>
    </Screen>
  );
}
