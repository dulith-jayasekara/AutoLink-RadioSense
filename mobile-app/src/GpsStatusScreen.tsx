import { Ionicons } from '@expo/vector-icons';
import { requireOptionalNativeModule } from 'expo-modules-core';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PermissionsAndroid, Platform, Pressable, Text, View } from 'react-native';
import { Card, Header, Row, Screen, StatusBadge } from './components';
import type { GpsSharingState, WifiInfoNativeModule } from './wifi/wifiInfo';
import { useTheme } from './theme';

const STALE_AFTER_S = 10;
const gpsNative = requireOptionalNativeModule<WifiInfoNativeModule>('AutoLinkWifiInfo');

const EMPTY_STATE: GpsSharingState = {
  enabled: false,
  serviceRunning: false,
  latitude: null,
  longitude: null,
  accuracy: null,
  speed: null,
  heading: null,
  lastFixAt: null,
  lastUploadAt: null,
  lastError: null,
};

export function GpsStatusScreen() {
  const { colors } = useTheme();
  const [sharing, setSharing] = useState(EMPTY_STATE);
  const [permission, setPermission] = useState('Checking');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const refreshInFlight = useRef(false);

  const refreshState = useCallback(async () => {
    if (Platform.OS !== 'android' || !gpsNative || refreshInFlight.current) return;
    refreshInFlight.current = true;
    try {
      const state = await gpsNative.getGpsSharingState();
      setSharing(state);
      setError('');
      if (state.enabled && !state.serviceRunning) {
        await gpsNative.startGpsSharing();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      refreshInFlight.current = false;
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Location.getForegroundPermissionsAsync().then(({ status }) => {
      if (active) setPermission(status === 'granted' ? 'Granted' : 'Not granted');
    }).catch((e: unknown) => {
      if (active) setPermission(e instanceof Error ? e.message : String(e));
    });

    const initialRefresh = setTimeout(() => {
      void refreshState();
    }, 0);
    const timer = setInterval(() => {
      setNow(Date.now());
      void refreshState();
    }, 1000);
    return () => {
      active = false;
      clearTimeout(initialRefresh);
      clearInterval(timer);
    };
  }, [refreshState]);

  const startSharing = async () => {
    if (Platform.OS !== 'android' || !gpsNative) {
      setError('Continuous GPS sharing is available in the installed Android app.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const foreground = await Location.requestForegroundPermissionsAsync();
      if (foreground.status !== 'granted') {
        throw new Error('Allow location access to start GPS sharing.');
      }
      setPermission('Granted');

      const background = await Location.requestBackgroundPermissionsAsync();
      if (background.status !== 'granted') {
        throw new Error('Set location permission to “Allow all the time” to share GPS in the background.');
      }

      if (Number(Platform.Version) >= 33) {
        const notification = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
          {
            title: 'GPS sharing notification',
            message: 'A persistent notification is shown while AutoLink shares your location.',
            buttonPositive: 'Allow',
            buttonNegative: 'Cancel',
          },
        );
        if (notification !== PermissionsAndroid.RESULTS.GRANTED) {
          throw new Error('Allow notifications so Android can show the active GPS sharing service.');
        }
      }

      await gpsNative.startGpsSharing();
      await refreshState();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const stopSharing = async () => {
    if (!gpsNative) return;
    setBusy(true);
    setError('');
    try {
      await gpsNative.stopGpsSharing();
      await refreshState();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const age = sharing.lastFixAt !== null && now !== null
    ? Math.max(0, Math.round((now - sharing.lastFixAt) / 1000))
    : null;
  const fresh = age !== null && age <= STALE_AFTER_S;
  const formatAge = (timestamp: number | null) => {
    if (timestamp === null || now === null) return '-';
    return `${Math.max(0, Math.round((now - timestamp) / 1000))} s ago`;
  };
  const statusText = sharing.enabled
    ? sharing.serviceRunning ? 'Live GPS sharing is on' : 'Restoring GPS sharing'
    : 'GPS sharing is off';
  const statusDetail = sharing.enabled
    ? sharing.lastError || (sharing.serviceRunning
      ? 'Requesting location about every second; Android may adjust the actual rate.'
      : 'The background location service is starting.')
    : 'Turn sharing on to send phone GPS fixes to the ESP32 over Wi-Fi.';
  const rows = [
    ['Latitude', sharing.latitude?.toFixed(6) ?? '-'],
    ['Longitude', sharing.longitude?.toFixed(6) ?? '-'],
    ['Accuracy', sharing.accuracy !== null ? `${sharing.accuracy.toFixed(1)} m` : '-'],
    ['Speed', sharing.speed !== null ? `${(sharing.speed * 3.6).toFixed(1)} km/h` : '-'],
    ['Heading', sharing.heading !== null ? `${sharing.heading.toFixed(0)}°` : '-'],
    ['Last GPS fix', formatAge(sharing.lastFixAt)],
    ['Last ESP32 upload', formatAge(sharing.lastUploadAt)],
    ['Location permission', permission],
    ['ESP32 link', sharing.lastError || (sharing.lastUploadAt ? 'Receiving updates' : 'Waiting for ESP32 Wi-Fi')],
  ];

  return (
    <Screen>
      <View style={{ flexDirection: 'row', paddingRight: 16 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
      </View>
      <Header title="GPS Status" subtitle="Phone GPS shared to the ESP32 over Wi-Fi" />
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons
            name="navigate-outline"
            size={27}
            color={sharing.enabled && fresh ? colors.success : colors.warning}
          />
          <View style={{ marginLeft: 14, flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>{statusText}</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 3 }}>
              {error || statusDetail}
            </Text>
          </View>
          <StatusBadge
            label={!sharing.enabled ? 'OFF' : fresh ? 'LIVE' : 'WAIT'}
            tone={sharing.enabled && fresh ? 'success' : 'warning'}
          />
        </Card>
        <Pressable
          accessibilityRole="button"
          disabled={busy || Platform.OS !== 'android' || !gpsNative}
          onPress={() => (sharing.enabled ? void stopSharing() : void startSharing())}
          style={{
            minHeight: 52,
            borderRadius: 16,
            backgroundColor: sharing.enabled ? colors.danger : colors.primary,
            opacity: busy || Platform.OS !== 'android' || !gpsNative ? 0.55 : 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 16,
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800' }}>
            {busy ? 'Please wait…' : sharing.enabled ? 'Turn GPS sharing OFF' : 'Turn live GPS sharing ON'}
          </Text>
        </Pressable>
        <Card>{rows.map(([label, value]) => <Row key={label} label={label} value={value} />)}</Card>
        <Text style={{ color: colors.textMuted, fontSize: 12, paddingHorizontal: 4 }}>
          Sharing continues in the background and resumes after a device reboot while enabled. Android shows an ongoing notification. GPS and Wi-Fi availability and Android power settings can affect delivery.
        </Text>
      </View>
    </Screen>
  );
}
