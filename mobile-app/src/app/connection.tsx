import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card, Header, PrimaryButton, Screen, StatusBadge } from '../components';
import { useTheme } from '../theme';

export default function ConnectionScreen() {
  const { colors } = useTheme();
  const [state, setState] = useState<'idle'|'success'|'failure'>('idle');
  return (
    <Screen>
      <View style={{ flexDirection:'row',alignItems:'center',paddingHorizontal:8 }}>
        <Pressable onPress={() => router.back()} style={{ width:44,height:44,alignItems:'center',justifyContent:'center' }}><Ionicons name="chevron-back" size={26} color={colors.text} /></Pressable>
      </View>
      <Header title="Connection setup" subtitle="AutoLink node connection preview" />
      <View style={{ paddingHorizontal:20,gap:12 }}>
        <Card>
          <View style={{ flexDirection:'row',alignItems:'center' }}>
            <View style={{ width:48,height:48,borderRadius:24,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center' }}><Ionicons name="wifi-outline" size= {24} color={colors.primary} /></View>
            <View style={{ flex:1,marginLeft:12 }}><Text style={{ color:colors.text,fontWeight:'800',fontSize:15 }}>AutoLink-Kandy</Text><Text style={{ color:colors.textMuted,fontSize:11,marginTop:3 }}>Available AutoLink node</Text></View>
            <StatusBadge label={state === 'success' ? 'Connected' : state === 'failure' ? 'Failed' : 'Available'} tone={state === 'success' ? 'success' : state === 'failure' ? 'danger' : 'neutral'} />
          </View>
        </Card>
        <Card>
          <Text style={{ color:colors.text,fontWeight:'800',fontSize:14 }}>Connection guidance</Text>
          {['Open WiFi settings on your phone','Select the AutoLink node SSID','Return to the app to review status'].map((step,i) => (
            <View key={step} style={{ flexDirection:'row',alignItems:'center',marginTop:12 }}>
              <View style={{ width:28,height:28,borderRadius:14,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center' }}><Text style={{ color:colors.primary,fontSize:11,fontWeight:'800' }}>{i+1}</Text></View>
              <Text style={{ flex:1,color:colors.textMuted,fontSize:12,marginLeft:10 }}>{step}</Text>
            </View>
          ))}
        </Card>
        {state !== 'idle' ? (
          <Card style={{ backgroundColor: state === 'success' ? colors.successSoft : colors.dangerSoft, borderColor: state === 'success' ? colors.success : colors.danger }}>
            <Text style={{ color: state === 'success' ? colors.success : colors.danger,fontWeight:'800' }}>{state === 'success' ? 'Connection preview successful' : 'Connection preview failed'}</Text>
          </Card>
        ) : null}
        <PrimaryButton title="Preview success" onPress={() => setState('success')} />
        <Pressable onPress={() => setState('failure')} style={{ height:52,borderRadius:16,borderWidth:1,borderColor:colors.border,alignItems:'center',justifyContent:'center',backgroundColor:colors.surface }}>
          <Text style={{ color:colors.text,fontWeight:'800' }}>Preview failure</Text>
        </Pressable>
      </View>
    </Screen>
  );
}
