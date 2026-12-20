export type NeighbourMessage = {
  id: string;
  text: string;
  sender: 'neighbour' | 'me';
  sentAt: number;
};

const conversations = new Map<string, NeighbourMessage[]>();
const sampleMessagesByMac = new Map<string, string>([
  ['A4:C1:38:9F:20:E1', 'Hello, I am nearby and receiving your beacon.'],
  ['A4:C1:38:72:AB:19', 'I can assist at the next junction if needed.'],
  ['A4:C1:38:33:10:7C', 'Signal is weak, but I am still connected.'],
]);
const sampleMessagesCreatedAt = Date.now();

export function getNeighbourConversation(mac: string): NeighbourMessage[] {
  const key = mac.toUpperCase();
  const messages = conversations.get(key);
  if (messages) return [...messages];
  return [{
    id: `${key}-sample`,
    text: sampleMessagesByMac.get(key) ?? 'Hello, I am nearby and receiving your beacon.',
    sender: 'neighbour',
    sentAt: sampleMessagesCreatedAt - 60_000,
  }];
}

export function addNeighbourMessage(mac: string, text: string) {
  const key = mac.toUpperCase();
  const messages = conversations.get(key) ?? getNeighbourConversation(key);
  messages.push({
    id: `${key}-${Date.now()}-${messages.length}`,
    text,
    sender: 'me',
    sentAt: Date.now(),
  });
  conversations.set(key, messages);
  return [...messages];
}
