import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { useEffect, useState } from 'react';
import { AppState, Image, Modal, PermissionsAndroid, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { IconButton, Screen } from '../../components';
import { getSelfNodeName, loadSelfNodeName, saveSelfNodeName } from '../../selfNodeState';
import {
  formatLoRaFrequency,
  getLoRaStatusLabel,
  getLoRaStatusTone,
  useLoRaStatus,
} from '../../loraStatus';
import { useTheme } from '../../theme';
import type { WifiInfoNativeModule } from '../../wifi/wifiInfo';

const wifiNative = requireOptionalNativeModule<WifiInfoNativeModule>('AutoLinkWifiInfo');

const shortcuts = [
  { title: 'LoRa Status', subtitle: '433 MHz connected', icon: 'radio-outline' as const, route: '/lora', group: 'Device Status' },
  { title: 'WiFi Status', subtitle: 'Node network', icon: 'wifi-outline' as const, route: '/wifi', group: 'Device Status' },
  { title: 'GPS Status', subtitle: 'Location available', icon: 'navigate-outline' as const, route: '/gps', group: 'Device Status' },
  { title: 'Battery Status', subtitle: 'Hardware demo', icon: 'battery-half-outline' as const, route: '/battery', group: 'Device Status' },
  { title: 'Neighbours', subtitle: '3 nearby nodes', icon: 'git-network-outline' as const, route: '/(tabs)/neighbours', group: 'Network Information' },
  { title: 'Hazard Database', subtitle: '12 saved records', icon: 'albums-outline' as const, route: '/(tabs)/hazards', group: 'Network Information' },
  { title: 'Report Hazard', subtitle: 'Create road alert', icon: 'warning-outline' as const, route: '/report-hazard', group: 'Driver Actions', accent: true },
  { title: 'Report SOS', subtitle: 'Emergency alert', icon: 'alert-circle-outline' as const, route: '/report-sos', group: 'Driver Actions', danger: true },
  { title: 'SOS Alerts', subtitle: 'View ongoing requests', icon: 'notifications-outline' as const, route: '/sos-alerts', group: 'Driver Actions' },
];

export default function HomeScreen() {
  const { colors } = useTheme();
  const { state: loraState } = useLoRaStatus();
  const [selfNodeName, setSelfNodeName] = useState(getSelfNodeName());
  const [nameLoaded, setNameLoaded] = useState(false);
  const [editingSelfNode, setEditingSelfNode] = useState(false);
  const [editedName, setEditedName] = useState(selfNodeName);
  const [nameError, setNameError] = useState('');
  const [nameStorageError, setNameStorageError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [nodeId, setNodeId] = useState(
    Platform.OS === 'android' && wifiNative ? 'Checking…' : 'Android only',
  );
  const [nodeIdError, setNodeIdError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadSelfNodeName()
      .then((name) => {
        if (active) {
          setSelfNodeName(name);
          setEditedName(name);
        }
      })
      .catch((error: unknown) => {
        if (active) setNameStorageError(errorMessage(error));
      })
      .finally(() => {
        if (active) setNameLoaded(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android' || !wifiNative) {
      return;
    }

    let active = true;
    const permission = Platform.Version >= 33
      ? PermissionsAndroid.PERMISSIONS.NEARBY_WIFI_DEVICES
      : PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;

    const refreshNodeId = async (requestPermission: boolean) => {
      try {
        let permissionGranted = await PermissionsAndroid.check(permission);
        if (!permissionGranted && requestPermission) {
          const result = await PermissionsAndroid.request(permission, {
            title: 'Wi-Fi information access',
            message: 'AutoLink RadioSense needs permission to show the connected ESP32 Wi-Fi MAC address.',
            buttonPositive: 'Allow',
            buttonNegative: 'Not now',
          });
          permissionGranted = result === PermissionsAndroid.RESULTS.GRANTED;
        }
        if (!active) return;
        if (!permissionGranted) {
          setNodeId('Permission required');
          setNodeIdError(null);
          return;
        }

        const snapshot = await wifiNative.getSnapshot();
        if (active) {
          setNodeId(
            snapshot.status === 'CONNECTED' && snapshot.bssid
              ? snapshot.bssid
              : snapshot.status === 'CONNECTED'
                ? 'Unavailable'
                : 'Not connected to Wi-Fi',
          );
          setNodeIdError(null);
        }
      } catch (error) {
        if (active) {
          setNodeId('Unavailable');
          setNodeIdError(errorMessage(error));
        }
      }
    };

    void refreshNodeId(true);
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void refreshNodeId(false);
    }, 5000);
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshNodeId(false);
    });

    return () => {
      active = false;
      clearInterval(interval);
      appStateSubscription.remove();
    };
  }, []);

  function openNameEditor() {
    setEditedName(selfNodeName);
    setNameError(nameStorageError ? 'The saved name could not be loaded. Enter a name and save it again.' : '');
    setEditingSelfNode(true);
  }

  async function saveName() {
    if (!/^[A-Za-z0-9]{2,8}$/.test(editedName)) {
      setNameError('Use 2 to 8 letters or numbers. Spaces and symbols are not allowed.');
      return;
    }

    setSavingName(true);
    try {
      await saveSelfNodeName(editedName);
      setSelfNodeName(editedName);
      setNameStorageError(null);
      setEditingSelfNode(false);
    } catch (error) {
      setNameError(`Could not save the self node name: ${errorMessage(error)}`);
    } finally {
      setSavingName(false);
    }
  }

  return (
    <Screen>
      <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Edit self node name ${selfNodeName}`}
          onPress={openNameEditor}
          disabled={!nameLoaded}
          style={{ flex: 1, minWidth: 0, minHeight: 42, justifyContent: 'center' }}
        >
          <Text numberOfLines={1} style={{ color: colors.text, fontSize: 16, fontWeight: '900' }}>{selfNodeName}</Text>
          <Text numberOfLines={1} style={{ color: nodeIdError ? colors.danger : colors.textMuted, fontSize: 10, fontWeight: '700', marginTop: 2 }}>
            NodeID: {nodeIdError ? 'Unavailable' : nodeId}
          </Text>
        </Pressable>
        <LoRaStatusIndicator status={loraState.status} />
        <IconButton name="notifications-outline" badge onPress={() => router.push('/hazards')} />
      </View>
      <View style={{ paddingHorizontal: 20, marginTop: 4, marginBottom: 10 }}>
        <View style={{ width: '100%', aspectRatio: 2092 / 752, borderRadius: 18, overflow: 'hidden' }}>
          <Image
            source={require('../../../assets/images/autolink-banner-jungle.png')}
            accessibilityLabel="AutoLink RadioSense jungle banner"
            resizeMode="cover"
            style={{ width: '100%', height: '100%' }}
          />
        </View>
      </View>
      {['Device Status', 'Network Information', 'Driver Actions'].map((group) => (
        <View key={group} style={{ paddingHorizontal: 20, marginBottom: 16 }}>
          <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, marginBottom: 10 }}>{group.toUpperCase()}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {shortcuts.filter((item) => item.group === group).map((item) => (
              <Pressable
                key={item.title}
                onPress={() => router.push(item.route as any)}
                style={({ pressed }) => ({
                  width: '48.5%',
                  minHeight: 128,
                  borderRadius: 18,
                  backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
                  borderWidth: 1,
                  borderColor: item.danger ? colors.danger : item.accent ? colors.accent : colors.border,
                  padding: 14,
                })}
              >
                <View style={{
                  width: 38,
                  height: 38,
                  borderRadius: 12,
                  backgroundColor: item.danger ? colors.dangerSoft : item.accent ? colors.warningSoft : colors.primarySoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <Ionicons name={item.icon} size={21} color={item.danger ? colors.danger : item.accent ? colors.accent : colors.primary} />
                </View>
                <Text style={{ color: colors.text, fontWeight: '800', marginTop: 12, fontSize: 14 }}>{item.title}</Text>
                <Text style={{ color: colors.textMuted, marginTop: 3, fontSize: 11 }}>
                  {item.route === '/lora' ? (
                    loraState.connectionStatus === 'Connected'
                      ? `${formatLoRaFrequency(loraState.configuration)} · ${getLoRaStatusLabel(loraState.status)}`
                      : getLoRaStatusLabel(loraState.status)
                  ) : item.subtitle}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
      <Modal visible={editingSelfNode} transparent animationType="fade" onRequestClose={() => setEditingSelfNode(false)}>
        <View style={{ flex: 1, justifyContent: 'center', padding: 20, backgroundColor: '#0009' }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 18 }}>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>Self node name</Text>
            <TextInput
              accessibilityLabel="Custom self node name"
              value={editedName}
              onChangeText={(value) => {
                setEditedName(value);
                setNameError('');
              }}
              autoCorrect={false}
              autoCapitalize="characters"
              maxLength={8}
              placeholder="2-8 letters or numbers"
              placeholderTextColor={colors.textMuted}
              style={{ minHeight: 48, borderWidth: 1, borderColor: nameError ? colors.danger : colors.border, borderRadius: 12, paddingHorizontal: 12, marginTop: 16, color: colors.text }}
            />
            {nameError ? <Text accessibilityLiveRegion="polite" style={{ color: colors.danger, fontSize: 12, marginTop: 7 }}>{nameError}</Text> : null}
            <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 8 }}>
              Use 2-8 alphanumeric characters. The name is for local display only.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 18 }}>
              <Pressable disabled={savingName} onPress={() => setEditingSelfNode(false)} style={{ flex: 1, minHeight: 46, borderRadius: 13, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '800' }}>Cancel</Text>
              </Pressable>
              <Pressable disabled={savingName} onPress={() => void saveName()} style={{ flex: 1, minHeight: 46, borderRadius: 13, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', opacity: savingName ? 0.6 : 1 }}>
                <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>{savingName ? 'Saving…' : 'Save name'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function LoRaStatusIndicator({ status }: { status: 'initializing' | 'operational' | 'unavailable' | 'error' | 'unknown' }) {
  const { colors } = useTheme();
  const tone = getLoRaStatusTone(status);
  const statusColors = {
    success: { background: colors.successSoft, foreground: colors.success },
    warning: { background: colors.warningSoft, foreground: colors.warning },
    neutral: { background: colors.primarySoft, foreground: colors.primary },
    danger: { background: colors.dangerSoft, foreground: colors.danger },
  }[tone];
  const label = getLoRaStatusLabel(status);

  return (
    <View
      accessibilityLabel={`LoRa status: ${label}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, height: 32, borderRadius: 16, backgroundColor: statusColors.background }}
    >
      <Ionicons name="radio-outline" size={14} color={statusColors.foreground} />
      <Text style={{ color: statusColors.foreground, fontSize: 11, fontWeight: '800' }}>LoRa · {label}</Text>
    </View>
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
