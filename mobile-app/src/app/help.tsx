import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { Card, Header, Screen } from '../components';
import { useTheme } from '../theme';
export default function HelpScreen() {
  const { colors } = useTheme();
  const items = [['1. Connect','Open WiFi setup and join the available AutoLink node.'],['2. Review map','Use filters to inspect nodes and hazard locations.'],['3. Report safely','Add road hazards or use SOS only in a genuine emergency.']];
  return <Screen><View style={{ flexDirection:'row',alignItems:'center',paddingHorizontal:8 }}><Pressable onPress={() => router.back()} style={{ width:44,height:44,alignItems:'center',justifyContent:'center' }}><Ionicons name="chevron-back" size={26} color={colors.text} /></Pressable></View><Header title="Help" subtitle="Using AutoLink RadioSense" /><View style={{ paddingHorizontal:20,gap:10 }}>{items.map(([title,body]) => <Card key={title}><Text style={{ color:colors.text,fontWeight:'800',fontSize:14 }}>{title}</Text><Text style={{ color:colors.textMuted,fontSize:12,lineHeight:18,marginTop:6 }}>{body}</Text></Card>)}</View></Screen>;
}
