import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NeighbourEntry } from './data';
import {
  getNeighbourEntries,
  getNeighbourRepositoryRevision,
  subscribeToNeighbourRepository,
} from './neighbourRepository';
import { formatNodeId } from './neighbourSnapshot';

const CUSTOM_NAMES_STORAGE_KEY = 'autolink.neighbours.customNames.v1';
const MAC_PATTERN = /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/;
const customNamesByMac = new Map<string, string>();
const listeners = new Set<() => void>();
let customNamesRevision = 0;
let namesLoaded = false;
let namesLoadPromise: Promise<void> | null = null;

function publishCustomNames() {
  customNamesRevision += 1;
  listeners.forEach((listener) => listener());
}

export function subscribeToNeighbourState(listener: () => void) {
  listeners.add(listener);
  const unsubscribeRepository = subscribeToNeighbourRepository(listener);
  return () => {
    listeners.delete(listener);
    unsubscribeRepository();
  };
}

export function getNeighbourStateRevision() {
  return getNeighbourRepositoryRevision() + customNamesRevision;
}

export function loadNeighbourNames(): Promise<void> {
  if (namesLoaded) return Promise.resolve();
  if (namesLoadPromise) return namesLoadPromise;

  namesLoadPromise = (async () => {
    const stored = await AsyncStorage.getItem(CUSTOM_NAMES_STORAGE_KEY);
    if (stored !== null) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(stored);
      } catch {
        throw new Error('Saved neighbour names contain invalid JSON.');
      }

      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('Saved neighbour names have an invalid format.');
      }

      Object.entries(parsed).forEach(([mac, name]) => {
        if (MAC_PATTERN.test(mac) && typeof name === 'string' && /^[A-Za-z0-9]{2,8}$/.test(name)) {
          customNamesByMac.set(mac, name);
        }
      });
    }

    namesLoaded = true;
    publishCustomNames();
  })().finally(() => {
    namesLoadPromise = null;
  });

  return namesLoadPromise;
}

export function getUniqueNeighbours() {
  return getNeighbourEntries();
}

export function formatNeighbourMac(nodeID: NeighbourEntry['nodeID']) {
  return formatNodeId(nodeID);
}

export function findNeighbourByMac(mac: string | undefined) {
  if (!mac) return undefined;
  const target = mac.toUpperCase();
  return getUniqueNeighbours().find((neighbour) => formatNeighbourMac(neighbour.nodeID) === target);
}

export function getNeighbourName(neighbour: NeighbourEntry) {
  const mac = formatNeighbourMac(neighbour.nodeID);
  const customName = customNamesByMac.get(mac);
  if (customName) return customName;
  return getDefaultNeighbourName(neighbour);
}

export function getDefaultNeighbourName(neighbour: NeighbourEntry) {
  const mac = formatNeighbourMac(neighbour.nodeID);
  return `Node${mac.replace(/:/g, '').slice(-4)}`;
}

export async function saveNeighbourName(mac: string, name: string | null) {
  const key = mac.toUpperCase();
  if (!MAC_PATTERN.test(key)) throw new Error('Cannot save a neighbour name for an invalid MAC address.');

  if (name === null) customNamesByMac.delete(key);
  else if (/^[A-Za-z0-9]{2,8}$/.test(name)) customNamesByMac.set(key, name);
  else throw new Error('Neighbour name must contain 2 to 8 letters or numbers.');

  publishCustomNames();
  const savedNames = Object.fromEntries(customNamesByMac);
  await AsyncStorage.setItem(CUSTOM_NAMES_STORAGE_KEY, JSON.stringify(savedNames));
}

export function getNeighbourIndex(mac: string | undefined) {
  if (!mac) return -1;
  const target = mac.toUpperCase();
  return getUniqueNeighbours().findIndex((neighbour) => formatNeighbourMac(neighbour.nodeID) === target);
}
