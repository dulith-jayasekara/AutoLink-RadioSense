import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card, Header, Row, Screen, StatusBadge } from '../components';
import { neighbourSampleLoadedAt } from '../data';
import { findNeighbourByMac, getNeighbourIndex, getNeighbourName, formatNeighbourMac } from '../neighbourState';
import { useTheme } from '../theme';

const INT32_MIN = -2_147_483_648;
const UINT16_MAX = 65_535;
const UINT32_MAX = 4_294_967_295;
const NEIGHBOUR_TIMEOUT_MS = 120_000;

function isValidCoordinate(value: number, sentinel: number, limit: number) {
  return Number.isFinite(value) && value !== sentinel && Math.abs(value) <= limit;
}

function formatCoordinate(value: number, sentinel: number, limit: number) {
  return isValidCoordinate(value, sentinel, limit) ? `${(value / 10_000_000).toFixed(6)}°` : 'Unavailable';
}

function formatTimestamp(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds >= UINT32_MAX) return 'Unavailable';
  const date = new Date(seconds * 1000);
  return Number.isNaN(date.getTime()) ? 'Unavailable' : date.toLocaleString();
}

function formatLastSeen(lastSeen: number, now: number) {
  if (!Number.isFinite(lastSeen)) return 'Unavailable';
  const seconds = Math.max(0, Math.floor((now - lastSeen) / 1000));
  if (seconds < 5) return 'Just now';
  if (seconds < 60) return `${seconds} seconds ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
}

export default function NeighbourDetailsScreen() {
  const { mac } = useLocalSearchParams<{ mac?: string }>();
  const neighbour = findNeighbourByMac(mac);
  const { colors } = useTheme();
  const [now, setNow] = useState(neighbourSampleLoadedAt);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const index = getNeighbourIndex(mac);
  const name = neighbour ? getNeighbourName(neighbour, index) : 'Neighbour';
  const hasLastSeen = neighbour !== undefined && Number.isFinite(neighbour.lastSeen);
  const active = hasLastSeen && now - neighbour.lastSeen <= NEIGHBOUR_TIMEOUT_MS;
  const rssi = neighbour && Number.isFinite(neighbour.RSSI) ? `${neighbour.RSSI} dBm` : 'Unavailable';
  const snr = neighbour && Number.isFinite(neighbour.SNR) ? `${neighbour.SNR.toFixed(1)} dB` : 'Unavailable';
  const displacement = neighbour && Number.isFinite(neighbour.displacement) && neighbour.displacement >= 0
    ? `${neighbour.displacement.toFixed(1)} m`
    : 'Unavailable';
  const heading = neighbour && Number.isFinite(neighbour.heading) && neighbour.heading !== UINT16_MAX && neighbour.heading <= 359
    ? `${neighbour.heading}°`
    : 'Unavailable';
  const speed = neighbour && Number.isFinite(neighbour.speed) && neighbour.speed !== UINT16_MAX
    ? `${(neighbour.speed * 0.036).toFixed(1)} km/h`
    : 'Unavailable';
  const pdr = neighbour?.pdrAvailable && Number.isFinite(neighbour.pdr)
    ? `${neighbour.pdr.toFixed(1)}%`
    : 'Collecting Data';

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
      </View>
      <Header title="Neighbour details" subtitle={neighbour ? name : 'Selected node unavailable'} />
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
            <Row label="Last received beacon" value={formatLastSeen(neighbour.lastSeen, now)} />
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
