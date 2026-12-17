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

export const neighbours = [
  { mac: 'A4:C1:38:9F:20:E1', name: 'Node Kandy 04', distance: '180 m', rssi: '-62 dBm', snr: '9.2 dB', speed: '42 km/h', heading: 'NE', active: true },
  { mac: 'A4:C1:38:72:AB:19', name: 'Node Colombo 12', distance: '420 m', rssi: '-71 dBm', snr: '7.8 dB', speed: '36 km/h', heading: 'N', active: true },
  { mac: 'A4:C1:38:33:10:7C', name: 'Node Galle 02', distance: '1.2 km', rssi: '-84 dBm', snr: '5.1 dB', speed: '28 km/h', heading: 'SW', active: false },
];
