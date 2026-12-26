import { requireOptionalNativeModule } from 'expo-modules-core';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState, Platform } from 'react-native';
import type { WifiInfoNativeModule, WifiSnapshot } from './wifi/wifiInfo';

export type LoRaStatus = 'initializing' | 'operational' | 'unavailable' | 'error' | 'unknown';
export type LoRaStatusTone = 'success' | 'warning' | 'neutral' | 'danger';

export type LoRaConfiguration = {
  frequencyHz: number;
  bandwidthHz: number;
  spreadingFactor: number;
  codingRateDenominator: number;
  txPowerDbm: number;
  syncWord: number;
  preambleLength: number;
  crcEnabled: boolean;
};

type LoRaMonitorState = {
  status: LoRaStatus;
  connectionStatus: 'Connected' | 'Disconnected';
  nodeId: string | null;
  configuration: LoRaConfiguration | null;
  lastUpdated: number | null;
  stale: boolean;
  detail: string;
};

type LoRaStatusContextValue = {
  state: LoRaMonitorState;
  refresh: () => Promise<void>;
  restartDevice: () => Promise<void>;
};

type DeviceInfo = {
  nodeId: string;
  available: boolean;
  status: LoRaStatus;
  configuration: LoRaConfiguration;
};

const DEVICE_ADDRESS = '192.168.4.1';
const POLL_INTERVAL_MS = 120_000;
const wifiNative = requireOptionalNativeModule<WifiInfoNativeModule>('AutoLinkWifiInfo');

const initialState: LoRaMonitorState = {
  status: 'initializing',
  connectionStatus: 'Disconnected',
  nodeId: null,
  configuration: null,
  lastUpdated: null,
  stale: false,
  detail: 'Checking for an AutoLink device on Wi-Fi.',
};

const LoRaStatusContext = createContext<LoRaStatusContextValue | null>(null);

export function LoRaStatusProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState(initialState);
  const requestInFlight = useRef(false);
  const lastVerifiedNetwork = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;

    let networkKey: string | null = null;
    try {
      if (Platform.OS !== 'android' || !wifiNative) {
        lastVerifiedNetwork.current = null;
        setState((previous) =>
          unavailableStateWithHistory(previous, 'Live ESP32 status is available on Android only.'));
        return;
      }

      const snapshot = await wifiNative.getSnapshot();
      networkKey = getDeviceNetworkKey(snapshot);
      if (!networkKey) {
        lastVerifiedNetwork.current = null;
        setState((previous) =>
          unavailableStateWithHistory(previous, 'Connect to the ESP32 Wi-Fi network to check its LoRa status.'));
        return;
      }

      const deviceInfo = await fetchDeviceInfo(wifiNative);
      if (!deviceInfo) {
        throw new Error('The device information response was not valid AutoLink data.');
      }

      lastVerifiedNetwork.current = networkKey;
      setState({
        status: deviceInfo.available ? deviceInfo.status : 'unavailable',
        connectionStatus: 'Connected',
        nodeId: deviceInfo.nodeId,
        configuration: deviceInfo.configuration,
        lastUpdated: Date.now(),
        stale: false,
        detail: deviceInfo.available
          ? statusDetail(deviceInfo.status)
          : 'This AutoLink device reports that LoRa is unavailable.',
      });
    } catch (error: unknown) {
      const errorText = getErrorMessage(error);
      const stillOnVerifiedNetwork =
        networkKey !== null && lastVerifiedNetwork.current === networkKey;

      if (!stillOnVerifiedNetwork) {
        lastVerifiedNetwork.current = null;
        setState((previous) => unavailableStateWithHistory(
          previous,
          networkKey
            ? `AutoLink device could not be verified: ${errorText}`
            : `Could not read the current Wi-Fi connection: ${errorText}`,
        ));
        return;
      }

      setState((previous) => {
        const detail =
          `Communication with the identified ESP32 failed: ${errorText}. Radio data may be stale.`;
        if (
          previous.status === 'unknown' &&
          previous.connectionStatus === 'Disconnected' &&
          previous.stale &&
          previous.detail === detail
        ) {
          return previous;
        }
        return {
          ...previous,
          status: 'unknown',
          connectionStatus: 'Disconnected',
          stale: true,
          detail,
        };
      });
    } finally {
      requestInFlight.current = false;
    }
  }, []);

  const restartDevice = useCallback(async () => {
    if (Platform.OS !== 'android' || !wifiNative) {
      throw new Error('ESP32 restart is available only in the installed Android app.');
    }

    const snapshot = await wifiNative.getSnapshot();
    const networkKey = getDeviceNetworkKey(snapshot);
    if (!networkKey || networkKey !== lastVerifiedNetwork.current) {
      throw new Error('Connect to the verified ESP32 Wi-Fi network before restarting it.');
    }

    await wifiNative.restartDevice();
    setState((previous) => ({
      ...previous,
      status: 'unknown',
      connectionStatus: 'Disconnected',
      stale: true,
      detail: 'Restart command accepted. Waiting for the ESP32 to restart.',
    }));
  }, []);

  useEffect(() => {
    const initialRefresh = setTimeout(() => {
      void refresh();
    }, 0);
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void refresh();
    }, POLL_INTERVAL_MS);
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void refresh();
    });

    return () => {
      clearTimeout(initialRefresh);
      clearInterval(interval);
      subscription.remove();
    };
  }, [refresh]);

  return (
    <LoRaStatusContext.Provider value={{ state, refresh, restartDevice }}>
      {children}
    </LoRaStatusContext.Provider>
  );
}

export function useLoRaStatus() {
  const context = useContext(LoRaStatusContext);
  if (!context) throw new Error('useLoRaStatus must be used inside LoRaStatusProvider');
  return context;
}

export function getLoRaStatusLabel(status: LoRaStatus): string {
  switch (status) {
    case 'initializing':
      return 'Initializing';
    case 'operational':
      return 'Operational';
    case 'unavailable':
      return 'Unavailable';
    case 'error':
      return 'Error';
    case 'unknown':
      return 'Unknown';
  }
}

export function getLoRaStatusTone(status: LoRaStatus): LoRaStatusTone {
  switch (status) {
    case 'operational':
      return 'success';
    case 'initializing':
    case 'unknown':
      return 'warning';
    case 'error':
      return 'danger';
    case 'unavailable':
      return 'neutral';
  }
}

export function formatLoRaFrequency(configuration: LoRaConfiguration | null): string {
  if (!configuration) return 'Unavailable';
  return `${formatNumber(configuration.frequencyHz / 1_000_000)} MHz`;
}

function getDeviceNetworkKey(snapshot: WifiSnapshot): string | null {
  if (!snapshot.wifiEnabled || !snapshot.connectionId || snapshot.gatewayIp !== DEVICE_ADDRESS) {
    return null;
  }
  return `${snapshot.connectionId}|${snapshot.gatewayIp}`;
}

async function fetchDeviceInfo(nativeModule: WifiInfoNativeModule): Promise<DeviceInfo | null> {
  const responseBody = await nativeModule.fetchDeviceInfo();
  const response: unknown = JSON.parse(responseBody);
  return parseDeviceInfo(response);
}

function parseDeviceInfo(value: unknown): DeviceInfo | null {
  if (!isRecord(value) || value.deviceType !== 'AutoLink RadioSense' ||
      typeof value.nodeId !== 'string' ||
      !/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(value.nodeId)) {
    return null;
  }

  const lora = value.lora;
  if (!isRecord(lora) || typeof lora.available !== 'boolean' ||
      !isLoRaStatus(lora.status) || !isRecord(lora.configuration)) {
    return null;
  }

  const configuration = parseConfiguration(lora.configuration);
  if (!configuration) return null;

  return {
    nodeId: value.nodeId,
    available: lora.available,
    status: lora.status,
    configuration,
  };
}

function parseConfiguration(value: Record<string, unknown>): LoRaConfiguration | null {
  const {
    frequencyHz,
    bandwidthHz,
    spreadingFactor,
    codingRateDenominator,
    txPowerDbm,
    syncWord,
    preambleLength,
    crcEnabled,
  } = value;

  if (!isIntegerInRange(frequencyHz, 100_000_000, 1_000_000_000) ||
      !isIntegerInRange(bandwidthHz, 1_000, 1_000_000) ||
      !isIntegerInRange(spreadingFactor, 5, 12) ||
      !isIntegerInRange(codingRateDenominator, 5, 8) ||
      !isIntegerInRange(txPowerDbm, -20, 30) ||
      !isIntegerInRange(syncWord, 0, 255) ||
      !isIntegerInRange(preambleLength, 1, 65_535) ||
      typeof crcEnabled !== 'boolean') {
    return null;
  }

  return {
    frequencyHz,
    bandwidthHz,
    spreadingFactor,
    codingRateDenominator,
    txPowerDbm,
    syncWord,
    preambleLength,
    crcEnabled,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isLoRaStatus(value: unknown): value is LoRaStatus {
  return value === 'initializing' || value === 'operational' ||
    value === 'unavailable' || value === 'error' || value === 'unknown';
}

function isIntegerInRange(value: unknown, minimum: number, maximum: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) &&
    value >= minimum && value <= maximum;
}

function unavailableState(detail: string): LoRaMonitorState {
  return {
    status: 'unavailable',
    connectionStatus: 'Disconnected',
    nodeId: null,
    configuration: null,
    lastUpdated: null,
    stale: false,
    detail,
  };
}

function unavailableStateWithHistory(
  previous: LoRaMonitorState,
  detail: string,
): LoRaMonitorState {
  if (previous.lastUpdated === null) return unavailableState(detail);
  if (
    previous.status === 'unavailable' &&
    previous.connectionStatus === 'Disconnected' &&
    previous.stale &&
    previous.detail === detail
  ) {
    return previous;
  }
  return {
    ...previous,
    status: 'unavailable',
    connectionStatus: 'Disconnected',
    stale: true,
    detail,
  };
}

function statusDetail(status: LoRaStatus): string {
  switch (status) {
    case 'initializing':
      return 'The ESP32 is initializing its LoRa radio.';
    case 'operational':
      return 'The ESP32 reports that its LoRa radio initialized successfully.';
    case 'unavailable':
      return 'The ESP32 reports that LoRa is unavailable.';
    case 'error':
      return 'The ESP32 reports a LoRa initialization error.';
    case 'unknown':
      return 'The ESP32 cannot currently confirm its LoRa radio state.';
  }
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unexpected communication failure';
}
