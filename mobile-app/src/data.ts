export type Hazard = {
  id: string;
  category: string;
  severity: 'High' | 'Medium' | 'Low';
  location: string;
  time: string;
  origin: string;
  status: 'Received' | 'Sent' | 'Pending' | 'Relayed';
  description: string;
};

export const hazards: Hazard[] = [
  { id: 'HZ-2401', category: 'Road obstruction', severity: 'High', location: 'A2 - 4.8 km', time: 'Today, 10:42', origin: 'NODE-A20', status: 'Received', description: 'A large fallen branch is partially blocking the outer lane.' },
  { id: 'HZ-2398', category: 'Heavy rainfall', severity: 'Medium', location: 'Kandy Road', time: 'Today, 09:16', origin: 'NODE-C14', status: 'Received', description: 'Heavy rainfall with reduced visibility reported ahead.' },
  { id: 'HZ-2394', category: 'Vehicle breakdown', severity: 'Low', location: 'Ring Road', time: 'Yesterday, 17:05', origin: 'NODE-B07', status: 'Sent', description: 'Stopped vehicle remains on the road shoulder.' },
  { id: 'HZ-2389', category: 'Accident', severity: 'High', location: 'Colombo 03', time: 'Yesterday, 15:31', origin: 'This node', status: 'Pending', description: 'Minor vehicle collision at the central intersection.' },
  { id: 'HZ-2381', category: 'Slippery road', severity: 'Medium', location: 'A1 - 12.1 km', time: 'Yesterday, 12:10', origin: 'NODE-D32', status: 'Relayed', description: 'Wet surface and reduced traction reported by multiple nodes.' },
];

export type NeighbourEntry = {
  nodeID: [number, number, number, number, number, number];
  defaultName: string;
  lastSeen: number;
  RSSI: number;
  SNR: number;
  latitude: number;
  longitude: number;
  heading: number;
  speed: number;
  timestamp: number;
  lastGpsMeasurementTimestamp: number;
  displacement: number;
  lastSequence: number;
  packetsReceived: number;
  packetsLost: number;
  pdr: number;
  pdrAvailable: boolean;
};

export const neighbourSampleLoadedAt = Date.now();
const sampleGpsTimestamp = Math.floor(neighbourSampleLoadedAt / 1000);

// Sample-only receipt times use epoch milliseconds for a live relative-age display.
// Firmware lastSeen is uptime-based and needs a live-source adapter to convert.
export const neighbours: NeighbourEntry[] = [
  {
    nodeID: [0xA4, 0xC1, 0x38, 0x9F, 0x20, 0xE1],
    defaultName: 'Node001',
    lastSeen: neighbourSampleLoadedAt - 7_000,
    RSSI: -62,
    SNR: 9.2,
    latitude: 72_906_000,
    longitude: 806_337_000,
    heading: 42,
    speed: 1_167,
    timestamp: sampleGpsTimestamp - 12,
    lastGpsMeasurementTimestamp: sampleGpsTimestamp - 12,
    displacement: 180.2,
    lastSequence: 248,
    packetsReceived: 1_284,
    packetsLost: 23,
    pdr: 98.2,
    pdrAvailable: true,
  },
  {
    nodeID: [0xA4, 0xC1, 0x38, 0x72, 0xAB, 0x19],
    defaultName: 'Node002',
    lastSeen: neighbourSampleLoadedAt - 42_000,
    RSSI: -71,
    SNR: 7.8,
    latitude: 69_270_790,
    longitude: 798_612_440,
    heading: 0,
    speed: 1_000,
    timestamp: sampleGpsTimestamp - 54,
    lastGpsMeasurementTimestamp: sampleGpsTimestamp - 54,
    displacement: 420.7,
    lastSequence: 92,
    packetsReceived: 843,
    packetsLost: 12,
    pdr: 98.6,
    pdrAvailable: true,
  },
  {
    nodeID: [0xA4, 0xC1, 0x38, 0x33, 0x10, 0x7C],
    defaultName: 'Node003',
    lastSeen: neighbourSampleLoadedAt - 185_000,
    RSSI: -84,
    SNR: 5.1,
    latitude: -2_147_483_648,
    longitude: -2_147_483_648,
    heading: 65_535,
    speed: 65_535,
    timestamp: 4_294_967_295,
    lastGpsMeasurementTimestamp: sampleGpsTimestamp - 240,
    displacement: Number.NaN,
    lastSequence: 39,
    packetsReceived: 39,
    packetsLost: 4,
    pdr: 0,
    pdrAvailable: false,
  },
];
