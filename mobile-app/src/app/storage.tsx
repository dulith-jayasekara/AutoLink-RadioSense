import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { Card, Header, Row, Screen } from '../components';
import { useTheme } from '../theme';
export default function StorageScreen() {
  const { colors } = useTheme();
  return <Screen><View style={{ flexDirection:'row',alignItems:'center',paddingHorizontal:8 }}><Pressable onPress={() => router.back()} style={{ width:44,height:44,alignItems:'center',justifyContent:'center' }}><Ionicons name="chevron-back" size={26} color={colors.text} /></Pressable></View><Header title="Local storage" subtitle="Database management preview" /><View style={{ paddingHorizontal:20,gap:12 }}><Card><Row label="Stored hazards" value="12 records" /><Row label="Neighbour cache" value="3 nodes" /><Row label="Database size" value="2.4 MB" /><Row label="Free device storage" value="18.6 GB" /></Card><Card><Text style={{ color:colors.text,fontWeight:'800' }}>Store-Carry-Forward buffer</Text><Text style={{ color:colors.textMuted,fontSize:12,marginTop:5 }}>0 pending records · 4 relayed records</Text></Card></View></Screen>;
}
