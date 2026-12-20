import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';
import { Card, Header, PrimaryButton, Screen, StatusBadge } from '../components';
import { useTheme } from '../theme';

type SosRequest = {
  id: string;
  type: string;
  description: string;
  location: string;
  time: string;
  status: 'Awaiting response' | 'Help on the way' | 'Resolved';
};

const demoRequests: SosRequest[] = [
  {
    id: 'SOS-1042',
    type: 'Vehicle breakdown',
    description: 'Vehicle stopped on the road shoulder. Assistance requested.',
    location: 'A2 · 4.8 km',
    time: 'Today, 10:42',
    status: 'Awaiting response',
  },
  {
    id: 'SOS-1038',
    type: 'Medical emergency',
    description: 'Driver needs assistance. Another node has acknowledged.',
    location: 'Kandy Road',
    time: 'Today, 09:16',
    status: 'Help on the way',
  },
];

export default function SosAlertsScreen() {
  const { colors } = useTheme();
  const [requests, setRequests] = useState(demoRequests);
  const [filter, setFilter] = useState<'Ongoing' | 'Resolved'>('Ongoing');
  const [editing, setEditing] = useState<SosRequest | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SosRequest | null>(null);
  const [type, setType] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [status, setStatus] = useState<SosRequest['status']>('Awaiting response');

  const visibleRequests = requests.filter((request) =>
    filter === 'Resolved' ? request.status === 'Resolved' : request.status !== 'Resolved',
  );

  function openForm(request?: SosRequest) {
    setEditing(request ?? null);
    setType(request?.type ?? 'Vehicle emergency');
    setDescription(request?.description ?? '');
    setLocation(request?.location ?? 'Current location preview');
    setStatus(request?.status ?? 'Awaiting response');
    setShowForm(true);
  }

  function saveRequest() {
    if (!type.trim() || !description.trim() || !location.trim()) return;

    if (editing) {
      setRequests((current) =>
        current.map((request) =>
          request.id === editing.id
            ? { ...request, type: type.trim(), description: description.trim(), location: location.trim(), status }
            : request,
        ),
      );
    } else {
      setRequests((current) => [
        {
          id: `SOS-${Date.now().toString().slice(-4)}`,
          type: type.trim(),
          description: description.trim(),
          location: location.trim(),
          time: 'Just now',
          status,
        },
        ...current,
      ]);
    }
    setShowForm(false);
  }

  function changeStatus(request: SosRequest) {
    const nextStatus: SosRequest['status'] =
      request.status === 'Awaiting response' ? 'Help on the way' : 'Resolved';
    setRequests((current) =>
      current.map((item) => item.id === request.id ? { ...item, status: nextStatus } : item),
    );
  }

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
      <Header
        title="SOS Alerts"
        subtitle="Sample requests · changes are temporary"
        right={
          <Pressable
            accessibilityRole="button"
            onPress={() => openForm()}
            style={{ height: 42, borderRadius: 14, paddingHorizontal: 12, backgroundColor: colors.danger, flexDirection: 'row', alignItems: 'center', gap: 6 }}
          >
            <Ionicons name="add" size={20} color="#FFFFFF" />
            <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>Add</Text>
          </Pressable>
        }
      />
      <View style={{ paddingHorizontal: 20 }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.dangerSoft, borderColor: colors.dangerSoft, marginBottom: 14 }}>
          <Ionicons name="information-circle-outline" size={20} color={colors.danger} />
          <Text style={{ flex: 1, color: colors.text, fontSize: 12, lineHeight: 18, marginLeft: 9 }}>
            Demo only. SOS requests are not sent or saved after leaving this screen.
          </Text>
        </Card>
        <View style={{ flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 15, borderWidth: 1, borderColor: colors.border, padding: 4, marginBottom: 14 }}>
          {(['Ongoing', 'Resolved'] as const).map((item) => (
            <Pressable
              key={item}
              onPress={() => setFilter(item)}
              style={{ flex: 1, height: 40, borderRadius: 11, backgroundColor: filter === item ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: filter === item ? '#FFFFFF' : colors.textMuted, fontSize: 12, fontWeight: '800' }}>
                {item}{item === 'Ongoing' ? ` · ${requests.filter((request) => request.status !== 'Resolved').length}` : ''}
              </Text>
            </Pressable>
          ))}
        </View>
        {visibleRequests.length ? (
          <View style={{ gap: 10 }}>
            {visibleRequests.map((request) => (
              <Card key={request.id} style={{ padding: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="alert-circle" size={23} color={colors.danger} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 11 }}>
                    <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>{request.type}</Text>
                    <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 3 }}>{request.id} · {request.time}</Text>
                  </View>
                  <StatusBadge
                    label={request.status}
                    tone={request.status === 'Resolved' ? 'success' : request.status === 'Help on the way' ? 'warning' : 'danger'}
                  />
                </View>
                <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 12 }}>{request.description}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
                  <Ionicons name="location-outline" size={15} color={colors.textMuted} />
                  <Text style={{ color: colors.textMuted, fontSize: 11, marginLeft: 5 }}>{request.location}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => openForm(request)}
                    style={{ flex: 1, minHeight: 42, borderRadius: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}
                  >
                    <Ionicons name="create-outline" size={16} color={colors.primary} />
                    <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>Edit</Text>
                  </Pressable>
                  {request.status !== 'Resolved' ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => changeStatus(request)}
                      style={{ flex: 1, minHeight: 42, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}
                    >
                      <Ionicons name="checkmark-circle-outline" size={16} color={colors.primary} />
                      <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>
                        {request.status === 'Awaiting response' ? 'Responding' : 'Resolve'}
                      </Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${request.id}`}
                    onPress={() => setDeleteTarget(request)}
                    style={{ width: 44, minHeight: 42, borderRadius: 12, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Ionicons name="trash-outline" size={17} color={colors.danger} />
                  </Pressable>
                </View>
              </Card>
            ))}
          </View>
        ) : (
          <Card style={{ alignItems: 'center', paddingVertical: 32 }}>
            <Ionicons name={filter === 'Resolved' ? 'checkmark-done-outline' : 'notifications-off-outline'} size={32} color={colors.textMuted} />
            <Text style={{ color: colors.text, fontWeight: '800', marginTop: 10 }}>No {filter.toLowerCase()} SOS requests</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>Requests shown here are frontend sample data.</Text>
          </Card>
        )}
      </View>

      <Modal visible={showForm} transparent animationType="fade" onRequestClose={() => setShowForm(false)}>
        <View style={{ flex: 1, justifyContent: 'center', padding: 20, backgroundColor: '#0009' }}>
          <Card>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginBottom: 14 }}>
              {editing ? 'Update SOS request' : 'Add demo SOS request'}
            </Text>
            {[
              { label: 'Emergency type', value: type, setValue: setType },
              { label: 'Description', value: description, setValue: setDescription },
              { label: 'Location', value: location, setValue: setLocation },
            ].map((field) => (
              <View key={field.label} style={{ marginBottom: 10 }}>
                <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700', marginBottom: 5 }}>{field.label}</Text>
                <TextInput
                  accessibilityLabel={field.label}
                  value={field.value}
                  onChangeText={field.setValue}
                  placeholder={field.label}
                  placeholderTextColor={colors.textMuted}
                  style={{ minHeight: 44, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, color: colors.text }}
                />
              </View>
            ))}
            <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700', marginBottom: 7 }}>Status</Text>
            <View style={{ flexDirection: 'row', gap: 7, marginBottom: 16 }}>
              {(['Awaiting response', 'Help on the way', 'Resolved'] as const).map((item) => (
                <Pressable
                  key={item}
                  onPress={() => setStatus(item)}
                  style={{ flex: 1, minHeight: 40, borderRadius: 10, paddingHorizontal: 4, backgroundColor: status === item ? colors.primary : colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ color: status === item ? '#FFFFFF' : colors.text, textAlign: 'center', fontSize: 10, fontWeight: '700' }}>
                    {item === 'Awaiting response' ? 'Awaiting' : item === 'Help on the way' ? 'Responding' : 'Resolved'}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => setShowForm(false)} style={{ flex: 1, minHeight: 46, borderRadius: 13, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '800' }}>Cancel</Text>
              </Pressable>
              <View style={{ flex: 1 }}>
                <PrimaryButton title={editing ? 'Save changes' : 'Add request'} onPress={saveRequest} />
              </View>
            </View>
          </Card>
        </View>
      </Modal>

      <Modal visible={deleteTarget !== null} transparent animationType="fade" onRequestClose={() => setDeleteTarget(null)}>
        <View style={{ flex: 1, justifyContent: 'center', padding: 20, backgroundColor: '#0009' }}>
          <Card>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800' }}>Delete this demo request?</Text>
            <Text style={{ color: colors.textMuted, fontSize: 13, marginTop: 8, marginBottom: 18 }}>
              {deleteTarget?.id} will be removed from this screen until it is reopened.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => setDeleteTarget(null)} style={{ flex: 1, minHeight: 46, borderRadius: 13, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '800' }}>Cancel</Text>
              </Pressable>
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  title="Delete"
                  danger
                  onPress={() => {
                    if (deleteTarget) setRequests((current) => current.filter((request) => request.id !== deleteTarget.id));
                    setDeleteTarget(null);
                  }}
                />
              </View>
            </View>
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}
