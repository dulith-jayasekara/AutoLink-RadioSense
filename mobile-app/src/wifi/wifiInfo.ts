export type WifiStatus = 'CONNECTED' | 'DISCONNECTED' | 'CONNECTING' | 'WI-FI DISABLED' | 'PERMISSION REQUIRED';

export type WifiSnapshot = {
  status: WifiStatus;
  wifiEnabled: boolean;
  permissionGranted: boolean;
  locationEnabled: boolean;
  ssid: string | null;
  bssid: string | null;
  phoneMac: string | null;
  phoneIp: string | null;
  gatewayIp: string | null;
  txMbps: number | null;
  rxMbps: number | null;
  rssi: number | null;
  frequencyMhz: number | null;
  security: string | null;
  connectionId: string | null;
  connectionStartedAt: number | null;
};

export type WifiInfoNativeModule = {
  startMonitoring(): Promise<WifiSnapshot>;
  getSnapshot(): Promise<WifiSnapshot>;
  fetchDeviceInfo(): Promise<string>;
  fetchNeighbourSnapshot(): Promise<string>;
  restartDevice(): Promise<void>;
  startGpsSharing(): Promise<void>;
  stopGpsSharing(): Promise<void>;
  getGpsSharingState(): Promise<GpsSharingState>;
  stopMonitoring(): Promise<void>;
  addListener(
    eventName: 'onWifiInfoChanged',
    listener: (snapshot: WifiSnapshot) => void,
  ): { remove(): void };
};

export type GpsSharingState = {
  enabled: boolean;
  serviceRunning: boolean;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  speed: number | null;
  heading: number | null;
  lastFixAt: number | null;
  lastUploadAt: number | null;
  lastError: string | null;
};

export const EMPTY_WIFI_SNAPSHOT: WifiSnapshot = {
  status: 'DISCONNECTED',
  wifiEnabled: false,
  permissionGranted: false,
  locationEnabled: false,
  ssid: null,
  bssid: null,
  phoneMac: null,
  phoneIp: null,
  gatewayIp: null,
  txMbps: null,
  rxMbps: null,
  rssi: null,
  frequencyMhz: null,
  security: null,
  connectionId: null,
  connectionStartedAt: null,
};

export function channelForFrequency(frequencyMhz: number | null): number | null {
  if (frequencyMhz === null) return null;
  if (frequencyMhz === 2484) return 14;
  if (frequencyMhz >= 2412 && frequencyMhz <= 2472 && (frequencyMhz - 2407) % 5 === 0) {
    return (frequencyMhz - 2407) / 5;
  }
  if (frequencyMhz >= 4910 && frequencyMhz <= 4980 && (frequencyMhz - 4000) % 5 === 0) {
    return (frequencyMhz - 4000) / 5;
  }
  if (frequencyMhz >= 5005 && frequencyMhz <= 5895 && (frequencyMhz - 5000) % 5 === 0) {
    return (frequencyMhz - 5000) / 5;
  }
  if (frequencyMhz >= 5955 && frequencyMhz <= 7115 && (frequencyMhz - 5950) % 5 === 0) {
    return (frequencyMhz - 5950) / 5;
  }
  return null;
}

export function bandForFrequency(frequencyMhz: number | null): string {
  if (frequencyMhz === null) return 'Unavailable';
  if (frequencyMhz >= 2400 && frequencyMhz < 2500) return '2.4 GHz';
  if (frequencyMhz >= 4900 && frequencyMhz < 5925) return '5 GHz';
  if (frequencyMhz >= 5925 && frequencyMhz < 7125) return '6 GHz';
  return 'Unavailable';
}

export function formatDuration(startedAt: number | null, now = Date.now()): string {
  if (startedAt === null || !Number.isFinite(startedAt)) return 'Unavailable';
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1000));
  const hours = Math.floor(seconds / 3600).toString().padStart(2, '0');
  const minutes = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
  const remainingSeconds = (seconds % 60).toString().padStart(2, '0');
  return `${hours}:${minutes}:${remainingSeconds}`;
}
