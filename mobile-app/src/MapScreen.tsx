import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, G, Polyline, Text as SvgText } from 'react-native-svg';
import { Card, Header, Row, Screen, StatusBadge } from './components';
import { ROUTE_LAT, ROUTE_LON, ROUTE_S } from './routeData';
import { useTheme } from './theme';

export type MapAlert = { id: string; label: string; latitude: number; longitude: number };
type Pos = { latitude: number; longitude: number };

const SIZE = 320;                       // drawing size in pixels
const PAD = 30;                         // keeps markers away from the edge
const N = ROUTE_LAT.length;
const TOTAL = ROUTE_S[N - 1];           // route length in metres
const OFF_ROUTE_LIMIT = 25;             // metres, from the proposal

// Straight-line distance between two GPS points, in metres.
function metres(la1: number, lo1: number, la2: number, lo2: number) {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLa = (la2 - la1) * rad;
  const dLo = (lo2 - lo1) * rad;
  const a = Math.sin(dLa / 2) ** 2 + Math.cos(la1 * rad) * Math.cos(la2 * rad) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Map matching: S = distance along the route of the nearest route point, off = distance from the route.
function matchRoute(lat: number, lon: number) {
  let bestOff = Infinity;
  let bestS = 0;
  for (let i = 0; i < N - 1; i++) {
    const k = Math.cos((ROUTE_LAT[i] * Math.PI) / 180);
    const bx = (ROUTE_LON[i + 1] - ROUTE_LON[i]) * 111320 * k;
    const by = (ROUTE_LAT[i + 1] - ROUTE_LAT[i]) * 110540;
    const px = (lon - ROUTE_LON[i]) * 111320 * k;
    const py = (lat - ROUTE_LAT[i]) * 110540;
    const seg2 = bx * bx + by * by;
    let t = seg2 === 0 ? 0 : (px * bx + py * by) / seg2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(px - t * bx, py - t * by);
    if (d < bestOff) {
      bestOff = d;
      bestS = ROUTE_S[i] + t * (ROUTE_S[i + 1] - ROUTE_S[i]);
    }
  }
  return { S: bestS, off: bestOff };
}

// The point on the route that is S metres from the start.
function pointAtS(S: number): Pos {
  const s = Math.max(0, Math.min(TOTAL, S));
  for (let i = 0; i < N - 1; i++) {
    if (s <= ROUTE_S[i + 1]) {
      const seg = ROUTE_S[i + 1] - ROUTE_S[i];
      const t = seg <= 0 ? 0 : (s - ROUTE_S[i]) / seg;
      return {
        latitude: ROUTE_LAT[i] + t * (ROUTE_LAT[i + 1] - ROUTE_LAT[i]),
        longitude: ROUTE_LON[i] + t * (ROUTE_LON[i + 1] - ROUTE_LON[i]),
      };
    }
  }
  return { latitude: ROUTE_LAT[N - 1], longitude: ROUTE_LON[N - 1] };
}

// alerts: real alerts received from other vehicles (wire these in later).
export function MapScreen({ alerts = [] }: { alerts?: MapAlert[] }) {
  const { colors } = useTheme();
  const [gps, setGps] = useState<Pos | null>(null);
  const [permission, setPermission] = useState('Checking');
  const [testS, setTestS] = useState<number | null>(null); // not null = test drive along the route
  const [testAlerts, setTestAlerts] = useState<MapAlert[]>([]);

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
          { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 },
          (loc) => setGps({ latitude: loc.coords.latitude, longitude: loc.coords.longitude }),
        );
        if (active) subscription = sub;
        else sub.remove();
      } catch {
        if (active) setPermission('Error');
      }
    })();
    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);

  const me: Pos | null = testS !== null ? pointAtS(testS) : gps;
  const myMatch = me ? matchRoute(me.latitude, me.longitude) : null;
  const all = [...alerts, ...testAlerts];

  // Testing helpers.
  const addTestAlert = () => {
    if (!myMatch) return;
    const p = pointAtS(myMatch.S + 400);
    const n = testAlerts.length + 1;
    setTestAlerts([...testAlerts, { id: `test-${n}`, label: `Test alert ${n}`, ...p }]);
  };
  const drive = (d: number) => setTestS(Math.max(0, Math.min(TOTAL, (testS ?? 0) + d)));

  // Convert GPS points to screen coordinates so the route, the vehicle and the alerts all fit.
  const k = Math.cos((ROUTE_LAT[0] * Math.PI) / 180);
  const lat0 = ROUTE_LAT[0];
  const lon0 = ROUTE_LON[0];
  const toXY = (la: number, lo: number) => ({ x: (lo - lon0) * k, y: la - lat0 });
  const routeXY = ROUTE_LAT.map((la, i) => toXY(la, ROUTE_LON[i]));
  const extra = [...(me ? [me] : []), ...all].map((p) => toXY(p.latitude, p.longitude));
  const pts = [...routeXY, ...extra];
  const minX = Math.min(...pts.map((p) => p.x));
  const maxX = Math.max(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y));
  const maxY = Math.max(...pts.map((p) => p.y));
  const span = Math.max(maxX - minX, maxY - minY, 0.0005);
  const scale = (SIZE - 2 * PAD) / span;
  const sx = (p: { x: number; y: number }) => SIZE / 2 + (p.x - (minX + maxX) / 2) * scale;
  const sy = (p: { x: number; y: number }) => SIZE / 2 - (p.y - (minY + maxY) / 2) * scale;
  const routeLine = routeXY.map((p) => `${sx(p).toFixed(1)},${sy(p).toFixed(1)}`).join(' ');
  const meXY = me ? toXY(me.latitude, me.longitude) : null;

  const offRoute = myMatch ? myMatch.off > OFF_ROUTE_LIMIT : false;
  const status = !me ? 'Waiting for GPS' : offRoute ? 'Off the route' : 'On the route';

  return (
    <Screen>
      <Header title="Map" subtitle="Recorded route, your position and alerts" />
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>{status}</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 3 }}>
              {permission === 'Denied'
                ? 'Allow location access in the phone settings'
                : testS !== null ? 'Test drive along the route' : 'Using the phone GPS'}
            </Text>
          </View>
          <StatusBadge label={!me ? 'WAIT' : offRoute ? 'OFF' : 'ON'} tone={me && !offRoute ? 'success' : 'warning'} />
        </Card>

        <Card style={{ alignItems: 'center' }}>
          <Svg width={SIZE} height={SIZE}>
            <Polyline points={routeLine} fill="none" stroke={colors.primary} strokeWidth={4} strokeLinejoin="round" />
            <Circle cx={sx(routeXY[0])} cy={sy(routeXY[0])} r={6} fill={colors.success} stroke="#fff" strokeWidth={2} />
            <Circle cx={sx(routeXY[N - 1])} cy={sy(routeXY[N - 1])} r={6} fill={colors.accent} stroke="#fff" strokeWidth={2} />
            {all.map((a) => {
              const p = toXY(a.latitude, a.longitude);
              return (
                <G key={a.id}>
                  <Circle cx={sx(p)} cy={sy(p)} r={9} fill={colors.danger} stroke="#fff" strokeWidth={2} />
                  <SvgText x={sx(p)} y={sy(p) - 14} fontSize={11} fill={colors.text} textAnchor="middle">{a.label}</SvgText>
                </G>
              );
            })}
            {meXY && me ? (
              <>
                <Circle cx={sx(meXY)} cy={sy(meXY)} r={10} fill="#2563eb" stroke="#fff" strokeWidth={3} />
                <SvgText x={sx(meXY)} y={sy(meXY) + 26} fontSize={12} fontWeight="bold" fill={colors.text} textAnchor="middle">You</SvgText>
              </>
            ) : null}
          </Svg>
          <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 4 }}>Green = start, orange = end, red = alert</Text>
        </Card>

        <Card>
          <Row label="Your latitude" value={me ? me.latitude.toFixed(6) : '-'} />
          <Row label="Your longitude" value={me ? me.longitude.toFixed(6) : '-'} />
          <Row label="Distance along route (S)" value={myMatch ? `${myMatch.S.toFixed(0)} m of ${TOTAL.toFixed(0)} m` : '-'} />
          <Row label="Distance from route" value={myMatch ? `${myMatch.off.toFixed(0)} m` : '-'} />
          {all.map((a) => {
            const m = matchRoute(a.latitude, a.longitude);
            const along = myMatch ? Math.abs(m.S - myMatch.S) : null;
            const line = me ? metres(me.latitude, me.longitude, a.latitude, a.longitude) : null;
            return (
              <Row
                key={`r${a.id}`}
                label={a.label}
                value={`${a.latitude.toFixed(5)}, ${a.longitude.toFixed(5)}${along !== null ? ` | ${along.toFixed(0)} m along route, ${line!.toFixed(0)} m straight` : ''}`}
              />
            );
          })}
        </Card>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={() => (testS === null ? setTestS(0) : setTestS(null))} style={{ flex: 1, backgroundColor: colors.surfaceAlt, padding: 12, borderRadius: 12, alignItems: 'center' }}>
            <Text style={{ color: colors.text, fontWeight: '700' }}>{testS === null ? 'Start test drive' : 'Use real GPS'}</Text>
          </Pressable>
          <Pressable onPress={addTestAlert} style={{ flex: 1, backgroundColor: colors.primary, padding: 12, borderRadius: 12, alignItems: 'center', opacity: me ? 1 : 0.5 }}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>Alert 400 m ahead</Text>
          </Pressable>
        </View>
        {testS !== null ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable onPress={() => drive(-100)} style={{ flex: 1, backgroundColor: colors.surfaceAlt, padding: 12, borderRadius: 12, alignItems: 'center' }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>Back 100 m</Text>
            </Pressable>
            <Pressable onPress={() => drive(100)} style={{ flex: 1, backgroundColor: colors.surfaceAlt, padding: 12, borderRadius: 12, alignItems: 'center' }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>Forward 100 m</Text>
            </Pressable>
          </View>
        ) : null}
        {testAlerts.length > 0 ? (
          <Pressable onPress={() => setTestAlerts([])} style={{ padding: 10, alignItems: 'center' }}>
            <Text style={{ color: colors.textMuted }}>Clear test alerts</Text>
          </Pressable>
        ) : null}
      </View>
    </Screen>
  );
}
