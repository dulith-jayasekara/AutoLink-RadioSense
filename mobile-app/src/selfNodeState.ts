import AsyncStorage from '@react-native-async-storage/async-storage';

export const DEFAULT_SELF_NODE_NAME = 'NODEXXX';

const SELF_NODE_NAME_STORAGE_KEY = '@autolink-radiosense/self-node-name';
const SELF_NODE_NAME_PATTERN = /^[A-Za-z0-9]{2,8}$/;

let selfNodeName = DEFAULT_SELF_NODE_NAME;

export function getSelfNodeName() {
  return selfNodeName;
}

export async function loadSelfNodeName(): Promise<string> {
  const storedName = await AsyncStorage.getItem(SELF_NODE_NAME_STORAGE_KEY);
  selfNodeName = storedName && SELF_NODE_NAME_PATTERN.test(storedName)
    ? storedName
    : DEFAULT_SELF_NODE_NAME;
  return selfNodeName;
}

export async function saveSelfNodeName(name: string): Promise<void> {
  if (!SELF_NODE_NAME_PATTERN.test(name)) {
    throw new Error('Self node name must contain 2 to 8 letters or numbers.');
  }

  await AsyncStorage.setItem(SELF_NODE_NAME_STORAGE_KEY, name);
  selfNodeName = name;
}
