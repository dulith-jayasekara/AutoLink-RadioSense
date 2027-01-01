import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useState, useSyncExternalStore } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card, Header, RefreshButton, Row, Screen, StatusBadge } from '../components';
import { getNeighbourSyncState, refreshNeighbourSnapshotNow } from '../neighbourRepository';
import { formatLastBeacon } from '../neighbourFormatting';
import { findNeighbourByMac, getNeighbourName, formatNeighbourMac, getNeighbourStateRevision, subscribeToNeighbourState } from '../neighbourState';
import { useTheme } from '../theme';

const INT32_MIN = -2_147_483_648;
const UINT16_MAX = 65_535;
const UINT32_MAX = 4_294_967_295;

function isValidCoordinate(
  value: number | null,
  sentinel: number,
  limit: number,
): value is number {
  return typeof value === 'number' && Number.isFinite(value) &&
    value !== sentinel && Math.abs(value) <= limit;
}

function formatCoordinate(value: number | null, sentinel: number, limit: number) {
  return isValidCoordinate(value, sentinel, limit) ? `${(value / 10_000_000).toFixed(6)}°` : 'Unavailable';
}

function formatTimestamp(seconds: number | null) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0 || seconds >= UINT32_MAX) return 'Unavailable';
  const date = new Date(seconds * 1000);
  return Number.isNaN(date.getTime()) ? 'Unavailable' : date.toLocaleString();
}

export default function NeighbourDetailsScreen() {
  const { mac } = useLocalSearchParams<{ mac?: string }>();
  useSyncExternalStore(subscribeToNeighbourState, getNeighbourStateRevision, getNeighbourStateRevision);
  const neighbour = findNeighbourByMac(mac);
  const { colors } = useTheme();
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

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

  const name = neighbour ? getNeighbourName(neighbour) : 'Neighbour';
  const hasLastSeen = neighbour !== undefined && Number.isFinite(neighbour.lastSeen);
  const active = hasLastSeen;
  const rssi = neighbour && Number.isFinite(neighbour.RSSI) ? `${neighbour.RSSI} dBm` : 'Unavailable';
  const snr = neighbour && typeof neighbour.SNR === 'number' && Number.isFinite(neighbour.SNR) ? `${neighbour.SNR.toFixed(1)} dB` : 'Unavailable';
  const displacement = neighbour && typeof neighbour.displacement === 'number' &&
    Number.isFinite(neighbour.displacement) && neighbour.displacement >= 0
    ? `${neighbour.displacement.toFixed(1)} m`
    : 'Unavailable';
  const heading = neighbour && typeof neighbour.heading === 'number' &&
    Number.isFinite(neighbour.heading) && neighbour.heading !== UINT16_MAX && neighbour.heading <= 359
    ? `${neighbour.heading}°`
    : 'Unavailable';
  const speed = neighbour && typeof neighbour.speed === 'number' &&
    Number.isFinite(neighbour.speed) && neighbour.speed !== UINT16_MAX
    ? `${(neighbour.speed * 0.036).toFixed(1)} km/h`
    : 'Unavailable';
  const pdr = neighbour?.pdrAvailable && typeof neighbour.pdr === 'number' && Number.isFinite(neighbour.pdr)
    ? `${neighbour.pdr.toFixed(1)}%`
    : 'Collecting Data';

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingRight: 16 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <RefreshButton
          accessibilityLabel="Refresh neighbour details"
          loading={manualRefreshing}
          onPress={() => void refreshManually()}
        />
      </View>
      <Header title="Neighbour details" subtitle={neighbour ? name : 'Selected node unavailable'} />
      {refreshError ? (
        <Text accessibilityLiveRegion="polite" style={{ color: colors.danger, fontSize: 12, paddingHorizontal: 20, paddingBottom: 8 }}>
          Could not refresh neighbour: {refreshError}
        </Text>
      ) : null}
      {neighbour ? (
        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          <Card>
            <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.7, marginBottom: 4 }}>IDENTIFICATION</Text>
            <Row label="Neighbour name" value={name} />
            <Row label="Full MAC address" value={formatNeighbourMac(neighbour.nodeID)} />
            <Row label="Current status" value={!hasLastSeen ? 'Unavailable' : active ? 'Active' : 'Stale'} />
          </Card>
          <Card>
            <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.7, marginBottom: 4 }}>SIGNAL INFORMATION</Text>
            <Row label="RSSI" value={rssi} />
            <Row label="SNR" value={snr} />
          </Card>
          <Card>
            <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.7, marginBottom: 4 }}>GEOGRAPHIC INFORMATION</Text>
            <Row label="Latitude" value={formatCoordinate(neighbour.latitude, INT32_MIN, 900_000_000)} />
            <Row label="Longitude" value={formatCoordinate(neighbour.longitude, INT32_MIN, 1_800_000_000)} />
            <Row label="Displacement" value={displacement} />
            <Row label="Heading" value={heading} />
            <Row label="Speed" value={speed} />
          </Card>
          <Card>
            <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.7, marginBottom: 4 }}>BEACON INFORMATION</Text>
            <Row label="Last Recieved Beacon" value={formatLastBeacon(neighbour)} />
            <Row label="Last accepted sequence" value={Number.isFinite(neighbour.lastSequence) ? String(neighbour.lastSequence) : 'Unavailable'} />
            <Row label="Total packets received" value={Number.isFinite(neighbour.packetsReceived) ? neighbour.packetsReceived.toLocaleString() : 'Unavailable'} />
            <Row label="Estimated packets lost" value={Number.isFinite(neighbour.packetsLost) ? neighbour.packetsLost.toLocaleString() : 'Unavailable'} />
            <Row label="Packet delivery ratio" value={pdr} />
          </Card>
          <Card>
            <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.7, marginBottom: 4 }}>GPS INFORMATION</Text>
            <Row label="Latest GPS measurement" value={formatTimestamp(neighbour.timestamp)} />
            <Row label="Last GPS timestamp ordering guard" value={formatTimestamp(neighbour.lastGpsMeasurementTimestamp)} />
          </Card>
        </View>
      ) : (
        <View style={{ paddingHorizontal: 20 }}>
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <StatusBadge label="Unavailable" tone="warning" />
            <Text style={{ color: colors.textMuted, marginTop: 10, textAlign: 'center' }}>
              This neighbour is not present in the current sample data.
            </Text>
          </Card>
        </View>
      )}
    </Screen>
  );
}
