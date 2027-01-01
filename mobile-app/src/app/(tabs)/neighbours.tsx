import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useSyncExternalStore, useState } from 'react';
import { AppState, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { Card, Header, RefreshButton, Screen, StatusBadge } from '../../components';
import type { NeighbourEntry } from '../../data';
import { getNeighbourSyncState, refreshNeighbourSnapshot, refreshNeighbourSnapshotNow } from '../../neighbourRepository';
import { formatLastBeacon } from '../../neighbourFormatting';
import {
  formatNeighbourMac,
  getDefaultNeighbourName,
  getNeighbourName,
  getNeighbourStateRevision,
  getUniqueNeighbours,
  loadNeighbourNames,
  saveNeighbourName,
  subscribeToNeighbourState,
} from '../../neighbourState';
import { useTheme } from '../../theme';
import type { WifiInfoNativeModule } from '../../wifi/wifiInfo';

const wifiNative = requireOptionalNativeModule<WifiInfoNativeModule>('AutoLinkWifiInfo');
const ESP32_GATEWAY_IP = '192.168.4.1';
const POLL_INTERVAL_MS = 2_000;

function formatDistance(distance: number | null) {
  if (typeof distance !== 'number' || !Number.isFinite(distance) || distance < 0) return 'Unavailable';
  return distance >= 1000 ? `${(distance / 1000).toFixed(1)} km` : `${Math.round(distance)} m`;
}

function SignalBars({ rssi }: { rssi: number | null }) {
  const { colors } = useTheme();
  const level = rssi === null || !Number.isFinite(rssi) ? 0 : rssi >= -60 ? 4 : rssi >= -70 ? 3 : rssi >= -82 ? 2 : 1;
  return (
    <View accessibilityLabel={`Signal strength ${rssi !== null && Number.isFinite(rssi) ? `${rssi} dBm` : 'unavailable'}`} style={{ height: 18, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
      {[5, 8, 12, 16].map((height, index) => (
        <View key={height} style={{ width: 4, height, borderRadius: 2, backgroundColor: index < level ? colors.primary : colors.border }} />
      ))}
    </View>
  );
}

export default function NeighboursScreen() {
  const { colors } = useTheme();
  useSyncExternalStore(subscribeToNeighbourState, getNeighbourStateRevision, getNeighbourStateRevision);
  const [editingNeighbour, setEditingNeighbour] = useState<NeighbourEntry | null>(null);
  const [editedName, setEditedName] = useState('');
  const [nameError, setNameError] = useState('');
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android' || !wifiNative) return undefined;
    let active = true;
    const refresh = () => {
      if (active) {
        void refreshNeighbourSnapshot();
      }
    };

    void loadNeighbourNames().catch((error: unknown) => {
      console.error('Could not load saved neighbour names:', error);
    });

    const wifiSubscription = wifiNative.addListener('onWifiInfoChanged', (snapshot) => {
      if (active && snapshot.wifiEnabled && snapshot.gatewayIp === ESP32_GATEWAY_IP) {
        refresh();
      }
    });

    void wifiNative.startMonitoring()
      .then((snapshot) => {
        if (active && snapshot.wifiEnabled && snapshot.gatewayIp === ESP32_GATEWAY_IP) {
          refresh();
        }
      })
      .catch((error: unknown) => {
        console.error('Could not monitor Wi-Fi for neighbour synchronization:', error);
      });

    refresh();
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') refresh();
    }, POLL_INTERVAL_MS);
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });

    return () => {
      active = false;
      clearInterval(interval);
      appStateSubscription.remove();
      wifiSubscription.remove();
      void wifiNative.stopMonitoring();
    };
  }, []));

  const uniqueNeighbours = getUniqueNeighbours();
  const activeCount = uniqueNeighbours.length;

  async function refreshManually() {
    if (manualRefreshing) return;
    setManualRefreshing(true);
    setRefreshError(null);
    try {
      await refreshNeighbourSnapshotNow();
      setRefreshError(getNeighbourSyncState().lastError);
    } catch (error: unknown) {
      setRefreshError(error instanceof Error ? error.message : 'Unexpected neighbour refresh failure.');
    } finally {
      setManualRefreshing(false);
    }
  }

  function openNameEditor(neighbour: NeighbourEntry) {
    setEditingNeighbour(neighbour);
    setEditedName(getNeighbourName(neighbour));
    setNameError('');
  }

  async function saveName() {
    if (!editingNeighbour) return;
    const mac = formatNeighbourMac(editingNeighbour.nodeID);
    if (!/^[A-Za-z0-9]{2,8}$/.test(editedName)) {
      setNameError('Use 2 to 8 letters or numbers. Spaces and symbols are not allowed.');
      return;
    }
    try {
      await saveNeighbourName(
        mac,
        editedName === getDefaultNeighbourName(editingNeighbour) ? null : editedName,
      );
      setEditingNeighbour(null);
    } catch (error: unknown) {
      setNameError(`Could not save neighbour name: ${error instanceof Error ? error.message : 'Storage error'}`);
    }
  }

  return (
    <Screen>
      <Header
        title="Neighbours"
        subtitle={`${activeCount} active · ${uniqueNeighbours.length} discovered`}
        right={
          <RefreshButton
            accessibilityLabel="Refresh neighbours"
            loading={manualRefreshing}
            onPress={() => void refreshManually()}
          />
        }
      />
      {refreshError ? (
        <Text accessibilityLiveRegion="polite" style={{ color: colors.danger, fontSize: 12, paddingHorizontal: 20, paddingBottom: 8 }}>
          Could not refresh neighbours: {refreshError}
        </Text>
      ) : null}
      <View style={{ paddingHorizontal: 20, gap: 10 }}>
        {uniqueNeighbours.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 36 }}>
            <Ionicons name="git-network-outline" size={34} color={colors.textMuted} />
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800', marginTop: 12 }}>No Neighbours Detected</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 18, marginTop: 5 }}>
              Nearby vehicle nodes will appear here when they are discovered.
            </Text>
          </Card>
        ) : uniqueNeighbours.map((node) => {
          const mac = formatNeighbourMac(node.nodeID);
          const hasLastSeen = Number.isFinite(node.lastSeen);
          const isActive = true;
          const name = getNeighbourName(node);
          return (
            <Card key={mac} style={{ padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: isActive ? colors.primarySoft : colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="car-sport-outline" size={23} color={isActive ? colors.primary : colors.textMuted} />
                </View>
                <View style={{ flex: 1, minWidth: 0, marginLeft: 11 }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Edit neighbour name ${name}`}
                    onPress={() => openNameEditor(node)}
                    style={{ minHeight: 30, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5 }}
                  >
                    <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }}>{name}</Text>
                  </Pressable>
                  <Text selectable style={{ color: colors.textMuted, fontSize: 11, letterSpacing: 0.3 }}>{mac}</Text>
                </View>
                <StatusBadge
                  label={!hasLastSeen ? 'Unavailable' : isActive ? 'Active' : 'Stale'}
                  tone={!hasLastSeen ? 'neutral' : isActive ? 'success' : 'warning'}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Message ${name}`}
                  onPress={() => router.push({ pathname: '/neighbour-chat', params: { mac } })}
                  style={{ width: 42, height: 42, marginLeft: 8, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name="chatbubble-ellipses-outline" size={20} color={colors.primary} />
                </Pressable>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 13, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 11 }}>
                <View style={{ width: '50%', minHeight: 48, paddingRight: 8 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 10 }}>DISPLACEMENT</Text>
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800', marginTop: 4 }}>{formatDistance(node.displacement)}</Text>
                </View>
                <View style={{ width: '50%', minHeight: 48 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 10 }}>SNR</Text>
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800', marginTop: 4 }}>
                    {typeof node.SNR === 'number' && Number.isFinite(node.SNR) ? `${node.SNR.toFixed(1)} dB` : 'Unavailable'}
                  </Text>
                </View>
                <View style={{ width: '50%', minHeight: 48, paddingRight: 8 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 10 }}>RSSI</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3 }}>
                    <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800' }}>
                      {typeof node.RSSI === 'number' && Number.isFinite(node.RSSI) ? `${node.RSSI} dBm` : 'Unavailable'}
                    </Text>
                    <SignalBars rssi={node.RSSI} />
                  </View>
                </View>
                <View style={{ width: '50%', minHeight: 48 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 10 }}>LAST BEACON</Text>
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800', marginTop: 4 }}>
                    {formatLastBeacon(node)}
                  </Text>
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/neighbour-details', params: { mac } })}
                style={{ minHeight: 42, borderTopWidth: 1, borderTopColor: colors.border, marginTop: 4, paddingTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }}
              >
                <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '800' }}>Details</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.primary} />
              </Pressable>
            </Card>
          );
        })}
      </View>

      <Modal visible={editingNeighbour !== null} transparent animationType="fade" onRequestClose={() => setEditingNeighbour(null)}>
        <View style={{ flex: 1, justifyContent: 'center', padding: 20, backgroundColor: '#0009' }}>
          <Card>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>Neighbour name</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 5 }}>
              {editingNeighbour ? formatNeighbourMac(editingNeighbour.nodeID) : ''}
            </Text>
            <TextInput
              accessibilityLabel="Custom neighbour name"
              value={editedName}
              onChangeText={(value) => {
                setEditedName(value);
                setNameError('');
              }}
              autoCorrect={false}
              autoCapitalize="characters"
              placeholder="2-8 letters or numbers"
              placeholderTextColor={colors.textMuted}
              style={{ minHeight: 48, borderWidth: 1, borderColor: nameError ? colors.danger : colors.border, borderRadius: 12, paddingHorizontal: 12, marginTop: 16, color: colors.text }}
            />
            {nameError ? <Text accessibilityLiveRegion="polite" style={{ color: colors.danger, fontSize: 12, marginTop: 7 }}>{nameError}</Text> : null}
            <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 8 }}>
              Use 2-8 alphanumeric characters. The assigned default name may be kept as-is. Local display only; never transmitted.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 18 }}>
              <Pressable onPress={() => setEditingNeighbour(null)} style={{ flex: 1, minHeight: 46, borderRadius: 13, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '800' }}>Cancel</Text>
              </Pressable>
              <Pressable onPress={() => void saveName()} style={{ flex: 1, minHeight: 46, borderRadius: 13, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Save name</Text>
              </Pressable>
            </View>
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}
