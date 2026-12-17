import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { Card, PrimaryButton, Screen } from '../components';
import { useTheme } from '../theme';

export default function ReportSOSScreen() {
  const { colors } = useTheme();
  const [type, setType] = useState('Vehicle emergency');
  const types = ['Vehicle emergency', 'Medical emergency', 'Accident assistance'];
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, marginTop: 4 }}>
        <Pressable onPress={() => router.back()} style={{ width:44,height:44,alignItems:'center',justifyContent:'center' }}><Ionicons name="close" size={24} color={colors.text} /></Pressable>
      </View>
      <View style={{ paddingHorizontal:20, paddingBottom:16 }}>
        <View style={{ width:64,height:64,borderRadius:32,backgroundColor:colors.dangerSoft,alignItems:'center',justifyContent:'center',marginBottom:12 }}>
          <Ionicons name="alert-circle" size={36} color={colors.danger} />
        </View>
        <Text style={{ color: colors.text, fontSize:28,fontWeight:'900' }}>Emergency SOS</Text>
        <Text style={{ color: colors.textMuted, marginTop:5 }}>Frontend confirmation preview only</Text>
      </View>
      <View style={{ paddingHorizontal:20,gap:12 }}>
        <Card>
          <Text style={{ color: colors.textMuted,fontSize:11,fontWeight:'800',marginBottom:10 }}>EMERGENCY TYPE</Text>
          {types.map((item) => (
            <Pressable key={item} onPress={() => setType(item)} style={{ height:48,flexDirection:'row',alignItems:'center',borderBottomWidth: item === types[types.length-1] ? 0 : 1,borderBottomColor:colors.border }}>
              <Text style={{ flex:1,color:colors.text,fontWeight:'700',fontSize:13 }}>{item}</Text>
              <Ionicons name={type === item ? 'radio-button-on' : 'radio-button-off'} size={20} color={type === item ? colors.danger : colors.textMuted} />
            </Pressable>
          ))}
        </Card>
        <Card style={{ flexDirection:'row',alignItems:'center' }}>
          <Ionicons name="location" size={20} color={colors.danger} />
          <View style={{ marginLeft:10 }}><Text style={{ color:colors.textMuted,fontSize:10 }}>CURRENT LOCATION PREVIEW</Text><Text style={{ color:colors.text,fontWeight:'700',fontSize:13,marginTop:3 }}>6.927079, 79.861244</Text></View>
        </Card>
        <Card>
          <Text style={{ color:colors.textMuted,fontSize:11,fontWeight:'800',marginBottom:8 }}>OPTIONAL DESCRIPTION</Text>
          <TextInput placeholder="Provide a short emergency detail..." placeholderTextColor={colors.textMuted} multiline style={{ minHeight:64,color:colors.text,textAlignVertical:'top' }} />
        </Card>
        <PrimaryButton danger title="Hold to preview SOS" onPress={() => Alert.alert('SOS preview', 'No emergency alert was transmitted.', [{ text:'Close', style:'cancel' }])} />
        <Text style={{ textAlign:'center',color:colors.textMuted,fontSize:11 }}>Accidental activation prevention enabled</Text>
      </View>
    </Screen>
  );
}
