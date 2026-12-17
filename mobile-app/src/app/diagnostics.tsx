import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { Card, Header, Screen, StatusBadge } from '../components';
import { useTheme } from '../theme';
export default function DiagnosticsScreen() {
  const { colors } = useTheme();
  const items = [['LoRa radio','Normal','success'],['WiFi link','Normal','success'],['GPS module','Good signal','success'],['Battery','Unavailable','warning']] as const;
  return <Screen><View style={{ flexDirection:'row',alignItems:'center',paddingHorizontal:8 }}><Pressable onPress={() => router.back()} style={{ width:44,height:44,alignItems:'center',justifyContent:'center' }}><Ionicons name="chevron-back" size={26} color={colors.text} /></Pressable></View><Header title="Diagnostics" subtitle="Frontend sample system status" /><View style={{ paddingHorizontal:20,gap:10 }}>{items.map(([label,status,tone]) => <Card key={label} style={{ flexDirection:'row',alignItems:'center' }}><Ionicons name="pulse-outline" size={20} color={colors.primary} /><Text style={{ flex:1,color:colors.text,fontWeight:'700',fontSize:13,marginLeft:10 }}>{label}</Text><StatusBadge label={status} tone={tone} /></Card>)}</View></Screen>;
}
