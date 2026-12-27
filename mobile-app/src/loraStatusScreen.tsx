import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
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
  const { state, refresh, restartDevice } = useLoRaStatus();
  const [restartConfirmationVisible, setRestartConfirmationVisible] = useState(false);
  const [restartInProgress, setRestartInProgress] = useState(false);
  const [restartError, setRestartError] = useState<string | null>(null);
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
          <Row label="Connection" value={state.connectionStatus} />
        </Card>

        <Card>
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>Device control</Text>
          <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 5, marginBottom: 12 }}>
            Restart the ESP32 and rerun its firmware. A fully unresponsive device may still need a physical reset or power cycle.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Restart ESP32"
            accessibilityState={{
              disabled: restartInProgress ||
                (Platform.OS !== 'web' && state.connectionStatus !== 'Connected'),
            }}
            disabled={restartInProgress ||
              (Platform.OS !== 'web' && state.connectionStatus !== 'Connected')}
            onPress={() => {
              setRestartError(null);
              setRestartConfirmationVisible(true);
            }}
            style={({ pressed }) => ({
              minHeight: 50,
              borderRadius: 14,
              backgroundColor: pressed ? '#B42318' : colors.danger,
              opacity: restartInProgress ||
                (Platform.OS !== 'web' && state.connectionStatus !== 'Connected') ? 0.55 : 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            })}
          >
            <Ionicons name="power-outline" size={18} color="#FFFFFF" />
            <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '800' }}>
              {restartInProgress ? 'Sending restart command…' : 'Restart ESP32'}
            </Text>
          </Pressable>
          {restartError ? (
            <Text accessibilityLiveRegion="polite" style={{ color: colors.danger, fontSize: 12, marginTop: 9 }}>
              {restartError}
            </Text>
          ) : null}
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
      <Modal
        visible={restartConfirmationVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRestartConfirmationVisible(false)}
      >
        <View style={{ flex: 1, justifyContent: 'center', padding: 20, backgroundColor: '#0009' }}>
          <Card>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>Restart ESP32?</Text>
            <Text style={{ color: colors.textMuted, fontSize: 13, lineHeight: 20, marginTop: 10 }}>
              This sends a restart command and reruns the firmware. It only works while the ESP32 control service can respond. If the board is fully hung, use its physical reset or power cycle.
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
              <Pressable
                accessibilityRole="button"
                disabled={restartInProgress}
                onPress={() => setRestartConfirmationVisible(false)}
                style={{ flex: 1, minHeight: 48, borderRadius: 13, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ color: colors.text, fontWeight: '800' }}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={restartInProgress}
                onPress={() => {
                  setRestartInProgress(true);
                  void restartDevice()
                    .then(() => setRestartConfirmationVisible(false))
                    .catch((error: unknown) => {
                      setRestartError(`Could not restart ESP32: ${errorMessage(error)}`);
                      setRestartConfirmationVisible(false);
                    })
                    .finally(() => setRestartInProgress(false));
                }}
                style={{ flex: 1, minHeight: 48, borderRadius: 13, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', opacity: restartInProgress ? 0.6 : 1 }}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>
                  {restartInProgress ? 'Restarting…' : 'Restart now'}
                </Text>
              </Pressable>
            </View>
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}

function formatBandwidth(bandwidthHz: number): string {
  const value = bandwidthHz / 1_000;
  return Number.isInteger(value) ? String(value) : value.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
