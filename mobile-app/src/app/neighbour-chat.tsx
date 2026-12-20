import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { findNeighbourByMac, getNeighbourIndex, getNeighbourName, formatNeighbourMac } from '../neighbourState';
import { addNeighbourMessage, getNeighbourConversation, type NeighbourMessage } from '../neighbourChatState';
import { useTheme } from '../theme';

function messageTime(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export default function NeighbourChatScreen() {
  const { mac } = useLocalSearchParams<{ mac?: string }>();
  const neighbour = findNeighbourByMac(mac);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [draftsByMac, setDraftsByMac] = useState<Record<string, string>>({});
  const [, forceMessageUpdate] = useState(0);
  const conversationKey = mac?.toUpperCase() ?? '';
  const messages: NeighbourMessage[] = mac ? getNeighbourConversation(mac) : [];
  const draft = draftsByMac[conversationKey] ?? '';

  const name = neighbour ? getNeighbourName(neighbour, getNeighbourIndex(mac)) : 'Neighbour';

  function sendMessage() {
    const text = draft.trim();
    if (!text || !mac) return;
    addNeighbourMessage(mac, text);
    forceMessageUpdate((version) => version + 1);
    setDraftsByMac((current) => ({ ...current, [conversationKey]: '' }));
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingTop: insets.top + 4, paddingHorizontal: 12, paddingBottom: 12, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', alignItems: 'center' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1, marginLeft: 5 }}>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800' }}>{name}</Text>
          <Text selectable style={{ color: colors.textMuted, fontSize: 11, marginTop: 3 }}>
            {neighbour ? formatNeighbourMac(neighbour.nodeID) : mac ?? 'Node unavailable'}
          </Text>
        </View>
        <Ionicons name="chatbubbles-outline" size={21} color={colors.primary} />
      </View>

      {neighbour ? (
        <>
          <View style={{ backgroundColor: colors.warningSoft, paddingHorizontal: 16, paddingVertical: 9 }}>
            <Text style={{ color: colors.warning, textAlign: 'center', fontSize: 11, fontWeight: '700' }}>
              Local conversation preview · messages are not transmitted
            </Text>
          </View>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 16, gap: 10 }}
            keyboardShouldPersistTaps="handled"
          >
            {messages.map((message) => {
              const isMine = message.sender === 'me';
              return (
                <View key={message.id} style={{ maxWidth: '84%', alignSelf: isMine ? 'flex-end' : 'flex-start', backgroundColor: isMine ? colors.primary : colors.surface, borderRadius: 16, borderBottomRightRadius: isMine ? 5 : 16, borderBottomLeftRadius: isMine ? 16 : 5, borderWidth: isMine ? 0 : 1, borderColor: colors.border, paddingHorizontal: 13, paddingVertical: 10 }}>
                  <Text style={{ color: isMine ? '#FFFFFF' : colors.text, fontSize: 14, lineHeight: 20 }}>{message.text}</Text>
                  <Text style={{ color: isMine ? '#D8EFF5' : colors.textMuted, fontSize: 10, textAlign: 'right', marginTop: 5 }}>{messageTime(message.sentAt)}</Text>
                </View>
              );
            })}
          </ScrollView>
          <View style={{ paddingHorizontal: 12, paddingVertical: 10, paddingBottom: Math.max(insets.bottom, 12), backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
            <TextInput
              accessibilityLabel={`Message ${name}`}
              value={draft}
              onChangeText={(text) => setDraftsByMac((current) => ({ ...current, [conversationKey]: text }))}
              onSubmitEditing={sendMessage}
              placeholder="Type a message"
              placeholderTextColor={colors.textMuted}
              multiline
              style={{ flex: 1, maxHeight: 100, minHeight: 44, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, color: colors.text, paddingHorizontal: 14, paddingVertical: 11 }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send preview message"
              onPress={sendMessage}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="send" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </>
      ) : (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <Ionicons name="alert-circle-outline" size={34} color={colors.textMuted} />
          <Text style={{ color: colors.text, fontWeight: '800', marginTop: 10 }}>Neighbour unavailable</Text>
          <Text style={{ color: colors.textMuted, textAlign: 'center', fontSize: 12, marginTop: 5 }}>
            This node is not present in the current sample data.
          </Text>
        </View>
      )}
    </View>
  );
}
