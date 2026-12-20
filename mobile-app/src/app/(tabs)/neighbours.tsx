import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';
import { Card, Header, Screen, StatusBadge } from '../../components';
import { neighbourSampleLoadedAt, type NeighbourEntry } from '../../data';
import { formatNeighbourMac, getNeighbourName, getUniqueNeighbours, saveNeighbourName } from '../../neighbourState';
import { useTheme } from '../../theme';

const NEIGHBOUR_TIMEOUT_MS = 120_000;

function formatRelativeTime(lastSeen: number, now: number) {
  if (!Number.isFinite(lastSeen)) return 'Unavailable';
  const seconds = Math.max(0, Math.floor((now - lastSeen) / 1000));
  if (seconds < 5) return 'Just now';
  if (seconds < 60) return `${seconds} seconds ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
}

function formatDistance(distance: number) {
  if (!Number.isFinite(distance) || distance < 0) return 'Unavailable';
  return distance >= 1000 ? `${(distance / 1000).toFixed(1)} km` : `${Math.round(distance)} m`;
}

function SignalBars({ rssi }: { rssi: number }) {
  const { colors } = useTheme();
  const level = !Number.isFinite(rssi) ? 0 : rssi >= -60 ? 4 : rssi >= -70 ? 3 : rssi >= -82 ? 2 : 1;
  return (
    <View accessibilityLabel={`Signal strength ${Number.isFinite(rssi) ? `${rssi} dBm` : 'unavailable'}`} style={{ height: 18, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
      {[5, 8, 12, 16].map((height, index) => (
        <View key={height} style={{ width: 4, height, borderRadius: 2, backgroundColor: index < level ? colors.primary : colors.border }} />
      ))}
    </View>
  );
}

export default function NeighboursScreen() {
  const { colors } = useTheme();
  const [now, setNow] = useState(neighbourSampleLoadedAt);
  const [, forceNameUpdate] = useState(0);
  const [editingNeighbour, setEditingNeighbour] = useState<NeighbourEntry | null>(null);
  const [editedName, setEditedName] = useState('');
  const [nameError, setNameError] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const uniqueNeighbours = getUniqueNeighbours();
  const activeCount = uniqueNeighbours.filter((neighbour) =>
    Number.isFinite(neighbour.lastSeen) && now - neighbour.lastSeen <= NEIGHBOUR_TIMEOUT_MS,
  ).length;

  function openNameEditor(neighbour: NeighbourEntry, index: number) {
    setEditingNeighbour(neighbour);
    setEditedName(getNeighbourName(neighbour, index));
    setNameError('');
  }

  function saveName() {
    if (!editingNeighbour) return;
    const mac = formatNeighbourMac(editingNeighbour.nodeID);
    const defaultName = editingNeighbour.defaultName;
    if (editedName === defaultName) {
      saveNeighbourName(mac, null);
    } else if (!/^[A-Za-z0-9]{2,8}$/.test(editedName)) {
      setNameError('Use 2 to 8 letters or numbers. Spaces and symbols are not allowed.');
      return;
    } else {
      saveNeighbourName(mac, editedName);
    }
    setEditingNeighbour(null);
    forceNameUpdate((version) => version + 1);
  }

  return (
    <Screen>
      <Header title="Neighbours" subtitle={`${activeCount} active · ${uniqueNeighbours.length} discovered`} />
      <View style={{ paddingHorizontal: 20, gap: 10 }}>
        {uniqueNeighbours.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 36 }}>
            <Ionicons name="git-network-outline" size={34} color={colors.textMuted} />
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800', marginTop: 12 }}>No Neighbours Detected</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 18, marginTop: 5 }}>
              Nearby vehicle nodes will appear here when they are discovered.
            </Text>
          </Card>
        ) : uniqueNeighbours.map((node, index) => {
          const mac = formatNeighbourMac(node.nodeID);
          const lastSeenAge = now - node.lastSeen;
          const hasLastSeen = Number.isFinite(node.lastSeen);
          const isActive = hasLastSeen && lastSeenAge <= NEIGHBOUR_TIMEOUT_MS;
          const name = getNeighbourName(node, index);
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
                    onPress={() => openNameEditor(node, index)}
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
                    {Number.isFinite(node.SNR) ? `${node.SNR.toFixed(1)} dB` : 'Unavailable'}
                  </Text>
                </View>
                <View style={{ width: '50%', minHeight: 48, paddingRight: 8 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 10 }}>RSSI</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3 }}>
                    <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800' }}>
                      {Number.isFinite(node.RSSI) ? `${node.RSSI} dBm` : 'Unavailable'}
                    </Text>
                    <SignalBars rssi={node.RSSI} />
                  </View>
                </View>
                <View style={{ width: '50%', minHeight: 48 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 10 }}>LAST BEACON</Text>
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800', marginTop: 4 }}>
                    {formatRelativeTime(node.lastSeen, now)}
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
              <Pressable onPress={saveName} style={{ flex: 1, minHeight: 46, borderRadius: 13, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Save name</Text>
              </Pressable>
            </View>
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}
