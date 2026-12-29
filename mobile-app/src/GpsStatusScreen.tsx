import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card, Header, Row, Screen, StatusBadge } from './components';
import { useTheme } from './theme';

const STALE_AFTER_S = 10; // older positions are reported as stale

export function GpsStatusScreen() {
  const { colors } = useTheme();
  const [fix, setFix] = useState<Location.LocationObject | null>(null);
  const [permission, setPermission] = useState('Checking');
  const [error, setError] = useState('');
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    let subscription: Location.LocationSubscription | undefined;

    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (!active) return;
        setPermission(status === 'granted' ? 'Granted' : 'Denied');
        if (status !== 'granted') return;

        const sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 5000, distanceInterval: 0 },
          (location) => setFix(location),
        );
        if (active) subscription = sub;
        else sub.remove(); // the screen was closed while we were waiting
      } catch (e) {
        if (active) setError(String(e));
      }
    })();

    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      active = false;
      subscription?.remove();
      clearInterval(timer);
    };
  }, []);

  const age = fix && now !== null ? Math.max(0, Math.round((now - fix.timestamp) / 1000)) : null;
  const fresh = age !== null && age <= STALE_AFTER_S;
  const c = fix?.coords;
  const rows = [
    ['Latitude', c ? c.latitude.toFixed(6) : '-'],
    ['Longitude', c ? c.longitude.toFixed(6) : '-'],
    ['Accuracy', c?.accuracy != null ? `${c.accuracy.toFixed(1)} m` : '-'],
    ['Speed', c?.speed != null && c.speed >= 0 ? `${(c.speed * 3.6).toFixed(1)} km/h` : '-'],
    ['Heading', c?.heading != null && c.heading >= 0 ? `${c.heading.toFixed(0)}°` : '-'],
    ['Last update', age === null ? '-' : `${age} s ago`],
    ['Location permission', permission],
  ];

  return (
    <Screen>
      <View style={{ flexDirection: 'row', paddingRight: 16 }}>
        <Pressable onPress={() => router.back()} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
      </View>
      <Header title="GPS Status" subtitle="Live position from this phone" />
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="navigate-outline" size={27} color={fresh ? colors.success : colors.warning} />
          <View style={{ marginLeft: 14, flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>
              {fresh ? 'GPS fix OK' : fix ? 'Position is old' : 'No GPS fix yet'}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 3 }}>
              {error || (permission === 'Denied' ? 'Allow location access in your device or browser settings' : 'Updates about every 5 seconds')}
            </Text>
          </View>
          <StatusBadge label={fresh ? 'LIVE' : 'WAIT'} tone={fresh ? 'success' : 'warning'} />
        </Card>
        <Card>{rows.map(([label, value]) => <Row key={label} label={label} value={value} />)}</Card>
      </View>
    </Screen>
  );
}
