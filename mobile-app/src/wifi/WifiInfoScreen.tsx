import { Ionicons } from '@expo/vector-icons';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  Linking,
  PermissionsAndroid,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import { Card, Header, Row, Screen } from '../components';
import { useLoRaStatus } from '../loraStatus';
import { useTheme } from '../theme';
import {
  bandForFrequency,
  channelForFrequency,
  EMPTY_WIFI_SNAPSHOT,
  formatDuration,
  type WifiInfoNativeModule,
  type WifiSnapshot,
  type WifiStatus,
} from './wifiInfo';

const wifiNative = requireOptionalNativeModule<WifiInfoNativeModule>('AutoLinkWifiInfo');
let automaticPermissionRequestMade = false;

const statusAppearance: Record<WifiStatus, { color: 'success' | 'warning' | 'danger' | 'primary'; icon: keyof typeof Ionicons.glyphMap }> = {
  CONNECTED: { color: 'success', icon: 'wifi' },
  DISCONNECTED: { color: 'warning', icon: 'wifi-outline' },
  CONNECTING: { color: 'primary', icon: 'sync-outline' },
  'WI-FI DISABLED': { color: 'danger', icon: 'wifi-outline' },
  'PERMISSION REQUIRED': { color: 'warning', icon: 'lock-closed-outline' },
};

function display(value: string | number | null | undefined, suffix = ''): string {
  return value === null || value === undefined || value === '' ? 'Unavailable' : `${value}${suffix}`;
}

export function WifiInfoScreen() {
  const { colors } = useTheme();
  const { state: loraState } = useLoRaStatus();
  const [snapshot, setSnapshot] = useState<WifiSnapshot>(EMPTY_WIFI_SNAPSHOT);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const nativeAvailable = Platform.OS === 'android' && wifiNative !== null;

  const refresh = useCallback(async () => {
    if (!nativeAvailable || !wifiNative) return;
    try {
      const next = await wifiNative.getSnapshot();
      setNow(Date.now());
      setPermissionDenied(!next.permissionGranted);
      setReadError(null);
      setSnapshot((previous) => shallowEqual(previous, next) ? previous : next);
    } catch (error) {
      setReadError(errorMessage(error));
    }
  }, [nativeAvailable]);

  const requestWifiPermission = useCallback(async (allowReprompt = false) => {
    if (Platform.OS !== 'android') return false;
    const permissions = [
      PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ...(Number(Platform.Version) >= 33
        ? [PermissionsAndroid.PERMISSIONS.NEARBY_WIFI_DEVICES]
        : []),
    ];
    const currentPermissions = await Promise.all(
      permissions.map((permission) => PermissionsAndroid.check(permission)),
    );
    if (currentPermissions.every(Boolean)) {
      setPermissionDenied(false);
      return true;
    }
    if (automaticPermissionRequestMade && !allowReprompt) {
      setPermissionDenied(true);
      return false;
    }

    automaticPermissionRequestMade = true;
    const result = await PermissionsAndroid.requestMultiple(permissions);
    const granted = permissions.every(
      (permission) => result[permission] === PermissionsAndroid.RESULTS.GRANTED,
    );
    setPermissionDenied(!granted);
    return granted;
  }, []);

  useEffect(() => {
    if (!nativeAvailable || !wifiNative) return;
    let active = true;
    const subscription = wifiNative.addListener('onWifiInfoChanged', (next) => {
      if (active) {
        setNow(Date.now());
        setPermissionDenied(!next.permissionGranted);
        setReadError(null);
        setSnapshot((previous) => shallowEqual(previous, next) ? previous : next);
      }
    });

    const start = async () => {
      try {
        const granted = await requestWifiPermission();
        if (!active) return;
        if (!granted) setPermissionDenied(true);
        const initial = await wifiNative.startMonitoring();
        if (active) {
          setNow(Date.now());
          setPermissionDenied(!initial.permissionGranted);
          setReadError(null);
          setSnapshot(initial);
        }
      } catch (error) {
        if (active) setReadError(errorMessage(error));
      }
    };
    void start();

    return () => {
      active = false;
      subscription.remove();
      void wifiNative.stopMonitoring();
    };
  }, [nativeAvailable, requestWifiPermission]);

  useEffect(() => {
    if (!nativeAvailable) return;
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void refresh();
    }, 5000);
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setNow(Date.now());
        void refresh();
      }
    });
    return () => {
      clearInterval(interval);
      appStateSubscription.remove();
    };
  }, [nativeAvailable, refresh]);

  useEffect(() => {
    if (snapshot.connectionStartedAt === null) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [snapshot.connectionStartedAt]);

  const status = nativeAvailable ? snapshot.status : EMPTY_WIFI_SNAPSHOT.status;
  const appearance = statusAppearance[status];
  const statusColor = appearance.color === 'success'
    ? colors.success
    : appearance.color === 'danger'
      ? colors.danger
      : appearance.color === 'primary'
        ? colors.primary
        : colors.warning;
  const frequency = snapshot.frequencyMhz;
  const duration = formatDuration(snapshot.connectionStartedAt, now);

  const retryPermission = async () => {
    try {
      const granted = await requestWifiPermission(true);
      if (granted) await refresh();
    } catch (error) {
      setReadError(errorMessage(error));
    }
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 16 }}>
        <Pressable onPress={() => router.back()} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
      </View>
      <Header title="Wi-Fi Information" subtitle="Live Android network details" />
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <Card style={{ borderColor: `${statusColor}55`, backgroundColor: colors.surface }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: `${statusColor}1A`, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={appearance.icon} size={24} color={statusColor} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: statusColor, fontSize: 15, fontWeight: '900' }}>
                {nativeAvailable ? status : 'ANDROID REQUIRED'}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
                {nativeAvailable
                  ? snapshot.status === 'CONNECTED'
                    ? snapshot.ssid
                      ? snapshot.ssid
                      : 'Connected, but Android did not provide the Wi-Fi name.'
                    : snapshot.status === 'PERMISSION REQUIRED'
                      ? 'Wi-Fi details are restricted until permission is granted.'
                      : 'No active connection to a Wi-Fi access point.'
                  : 'Install the Android application build to read system Wi-Fi information.'}
              </Text>
            </View>
          </View>
          <View style={{ marginTop: 8 }}>
            <Row label="Connection duration" value={snapshot.status === 'CONNECTED' ? duration : 'Unavailable'} />
          </View>
        </Card>

        {readError ? (
          <Card>
            <Text style={{ color: colors.danger, fontSize: 13, fontWeight: '800' }}>Android Wi-Fi information could not be read</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 6 }}>{readError}</Text>
          </Card>
        ) : null}

        {nativeAvailable && permissionDenied && snapshot.status !== 'WI-FI DISABLED' ? (
          <Card>
            <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>Wi-Fi permission is required</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 6 }}>
              {Number(Platform.Version) >= 33
                ? 'Grant Nearby devices and precise location permissions to let Android reveal the connected Wi-Fi name and access point MAC address.'
                : 'Grant precise location permission to let Android reveal the connected Wi-Fi name and access point MAC address.'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <ActionButton title="Try again" onPress={() => void retryPermission()} />
              <ActionButton title="Open settings" onPress={() => void Linking.openSettings()} />
            </View>
          </Card>
        ) : null}
        {nativeAvailable && snapshot.permissionGranted && !snapshot.locationEnabled ? (
          <Card>
            <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>Turn on Location</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 6 }}>
              Android hides Wi-Fi network names while Location is turned off. Enable Location in Quick Settings, then return to this page.
            </Text>
          </Card>
        ) : null}

        <SectionTitle title="Network Information" />
        <Card>
          <Row
            label="Connected Wi-Fi SSID"
            value={display(snapshot.ssid)}
          />
          <Row
            label="ESP32 Wi-Fi MAC (NodeID)"
            value={loraState.connectionStatus === 'Connected'
              ? display(loraState.nodeId)
              : 'Unavailable'}
          />
        </Card>

        <SectionTitle title="Signal & Link Information" />
        <Card>
          <Row label="Transmit link speed (TX)" value={display(snapshot.txMbps, ' Mbps')} />
          <Row label="Receive link speed (RX)" value={display(snapshot.rxMbps, ' Mbps')} />
          <SignalStrengthRow rssi={snapshot.rssi} />
          <Row label="Frequency band" value={bandForFrequency(frequency)} />
          <Row label="Channel" value={display(channelForFrequency(frequency))} />
          <Row label="Security type" value={snapshot.security ?? 'Unknown'} />
        </Card>
      </View>
    </Screen>
  );
}

function SectionTitle({ title }: { title: string }) {
  const { colors } = useTheme();
  return (
    <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800', marginTop: 4 }}>
      {title}
    </Text>
  );
}

function ActionButton({ title, onPress }: { title: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Text
      accessibilityRole="button"
      onPress={onPress}
      style={{ color: colors.primary, fontWeight: '800', fontSize: 13, paddingVertical: 8, paddingRight: 8 }}
    >
      {title}
    </Text>
  );
}

function SignalStrengthRow({ rssi }: { rssi: number | null }) {
  const { colors } = useTheme();
  const strength = rssi === null
    ? 0
    : rssi >= -55
      ? 4
      : rssi >= -67
        ? 3
        : rssi >= -75
          ? 2
          : rssi >= -85
            ? 1
            : 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <Text style={{ flex: 1, color: colors.textMuted, fontSize: 13 }}>Signal strength</Text>
      <View accessibilityLabel={`Wi-Fi signal strength: ${strength} of 4 bars`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, marginRight: 8 }}>
        {[6, 10, 14, 18].map((height, index) => (
          <View key={height} style={{ width: 4, height, borderRadius: 2, backgroundColor: index < strength ? colors.primary : colors.border }} />
        ))}
      </View>
      <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>{display(rssi, ' dBm')}</Text>
    </View>
  );
}

function shallowEqual(left: WifiSnapshot, right: WifiSnapshot): boolean {
  return Object.keys(left).every((key) => {
    const typedKey = key as keyof WifiSnapshot;
    return left[typedKey] === right[typedKey];
  });
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
