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
  lastSeen: number;
  RSSI: number;
  SNR: number | null;
  latitude: number | null;
  longitude: number | null;
  heading: number | null;
  speed: number | null;
  timestamp: number;
  lastReceivedTimestampMs: number | null;
  lastGpsMeasurementTimestamp: number;
  displacement: number | null;
  lastSequence: number;
  packetsReceived: number;
  packetsLost: number;
  pdr: number | null;
  pdrAvailable: boolean;
};
