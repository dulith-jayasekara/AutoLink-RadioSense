import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { Card, Header, Row, Screen, StatusBadge } from './components';
import {
  formatLoRaFrequency,
  getLoRaStatusLabel,
  getLoRaStatusTone,
  useLoRaStatus,
} from './loraStatus';
import { useTheme } from './theme';

export function LoRaStatusScreen() {
  const { colors } = useTheme();
  const { state, refresh } = useLoRaStatus();
  const configuration = state.configuration;
  const syncWord = configuration
    ? `0x${configuration.syncWord.toString(16).padStart(2, '0').toUpperCase()}`
    : 'Unavailable';
  const configRows: [string, string][] = [
    ['Frequency', formatLoRaFrequency(configuration)],
    ['Spreading Factor', configuration ? `SF${configuration.spreadingFactor}` : 'Unavailable'],
    ['Bandwidth', configuration ? `${formatBandwidth(configuration.bandwidthHz)} kHz` : 'Unavailable'],
    ['Coding Rate', configuration ? `4/${configuration.codingRateDenominator}` : 'Unavailable'],
    ['Transmission Power', configuration ? `${configuration.txPowerDbm} dBm` : 'Unavailable'],
    ['Sync Word', syncWord],
    ['Preamble Length', configuration ? String(configuration.preambleLength) : 'Unavailable'],
    ['CRC', configuration ? (configuration.crcEnabled ? 'Enabled' : 'Disabled') : 'Unavailable'],
  ];

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 16 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh LoRa status"
          onPress={() => void refresh()}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="refresh-outline" size={21} color={colors.text} />
        </Pressable>
      </View>
      <Header title="LoRa Status" subtitle="Live information reported by the ESP32" />
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{
            width: 52,
            height: 52,
            borderRadius: 16,
            backgroundColor: state.status === 'operational' ? colors.successSoft : colors.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <Ionicons
              name="radio-outline"
              size={27}
              color={state.status === 'operational' ? colors.success : colors.primary}
            />
          </View>
          <View style={{ marginLeft: 14, flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>
              {getLoRaStatusLabel(state.status)}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 3 }}>
              {state.detail}
            </Text>
          </View>
          <StatusBadge
            label={getLoRaStatusLabel(state.status).toUpperCase()}
            tone={getLoRaStatusTone(state.status)}
          />
        </Card>

        <Card>
          <View style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>ESP32 NodeID</Text>
            <Text selectable style={{ color: colors.text, fontSize: 14, fontWeight: '800', marginTop: 5 }}>
              {state.nodeId ?? 'Unavailable'}
            </Text>
          </View>
          <Row label="Connection" value={state.connectionStatus} />
        </Card>

        <Card>
          {configRows.map(([label, value]) => <Row key={label} label={label} value={value} />)}
        </Card>

        <Card>
          <Row
            label="Last Updated"
            value={state.lastUpdated ? new Date(state.lastUpdated).toLocaleString() : 'Never'}
          />
          {state.stale ? (
            <Text style={{ color: colors.warning, fontSize: 12, marginTop: 10 }}>
              Showing data from the last successful response; it may not reflect the current connection.
            </Text>
          ) : null}
        </Card>
      </View>
    </Screen>
  );
}

function formatBandwidth(bandwidthHz: number): string {
  const value = bandwidthHz / 1_000;
  return Number.isInteger(value) ? String(value) : value.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
}
