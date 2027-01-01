import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';
import type { NeighbourEntry } from './data';
import {
  parseNeighbourSnapshot,
  reconcileNeighbourSnapshot,
} from './neighbourSnapshot';
import type { WifiInfoNativeModule } from './wifi/wifiInfo';

const ESP32_GATEWAY_IP = '192.168.4.1';
const wifiNative = requireOptionalNativeModule<WifiInfoNativeModule>('AutoLinkWifiInfo');

export type NeighbourSyncState = {
  inFlight: boolean;
  reachable: boolean;
  lastSuccessfulSyncAt: number | null;
  lastError: string | null;
};

let neighbours: NeighbourEntry[] = [];
let revision = 0;
let syncState: NeighbourSyncState = {
  inFlight: false,
  reachable: false,
  lastSuccessfulSyncAt: null,
  lastError: null,
};
let inFlightRequest: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish() {
  revision += 1;
  listeners.forEach((listener) => listener());
}

export function subscribeToNeighbourRepository(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getNeighbourRepositoryRevision() {
  return revision;
}

export function getNeighbourEntries() {
  return neighbours;
}

export function getNeighbourSyncState() {
  return syncState;
}

function updateSyncState(next: NeighbourSyncState) {
  syncState = next;
}

export function refreshNeighbourSnapshot(): Promise<void> {
  if (inFlightRequest) return inFlightRequest;

  updateSyncState({ ...syncState, inFlight: true, lastError: null });
  inFlightRequest = (async () => {
    try {
      if (Platform.OS !== 'android' || !wifiNative) {
        throw new Error('Live neighbour data is available in the installed Android app.');
      }

      const wifi = await wifiNative.getSnapshot();
      if (!wifi.wifiEnabled || wifi.gatewayIp !== ESP32_GATEWAY_IP) {
        updateSyncState({
          ...syncState,
          reachable: false,
          lastError: 'Connect to the ESP32 Wi-Fi network to retrieve neighbours.',
        });
        return;
      }

      const responseBody = await wifiNative.fetchNeighbourSnapshot();
      const parsed = parseNeighbourSnapshot(responseBody);
      const reconciled = reconcileNeighbourSnapshot(neighbours, parsed);
      const changed = reconciled !== neighbours;
      neighbours = reconciled;
      updateSyncState({
        inFlight: true,
        reachable: true,
        lastSuccessfulSyncAt: Date.now(),
        lastError: null,
      });
      if (changed) publish();
    } catch (error: unknown) {
      updateSyncState({
        ...syncState,
        reachable: false,
        lastError: error instanceof Error ? error.message : 'Unexpected snapshot request failure.',
      });
    } finally {
      updateSyncState({ ...syncState, inFlight: false });
    }
  })().finally(() => {
    inFlightRequest = null;
  });

  return inFlightRequest;
}

export async function refreshNeighbourSnapshotNow(): Promise<void> {
  if (inFlightRequest) await inFlightRequest;
  await refreshNeighbourSnapshot();
}
