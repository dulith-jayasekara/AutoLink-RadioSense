import type { NeighbourEntry } from './data';

const MAC_PATTERN = /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i;
const MAX_NEIGHBOURS = 20;

type RawNeighbour = {
  nodeId: string;
  lastSeen: number;
  rssi: number;
  snr: number | null;
  latitude: number;
  longitude: number;
  heading: number;
  speed: number;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isInteger(value: unknown, minimum = 0, maximum = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) &&
    value >= minimum && value <= maximum;
}

function isFiniteNullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value));
}

function parseRawNeighbour(value: unknown): RawNeighbour | null {
  if (!isRecord(value) ||
      typeof value.nodeId !== 'string' || !MAC_PATTERN.test(value.nodeId) ||
      !isInteger(value.lastSeen, 0, 0xFFFFFFFF) ||
      !isInteger(value.rssi, -32768, 32767) ||
      !isFiniteNullableNumber(value.snr) ||
      !isInteger(value.latitude, -0x80000000, 0x7FFFFFFF) ||
      !isInteger(value.longitude, -0x80000000, 0x7FFFFFFF) ||
      !isInteger(value.heading, 0, 0xFFFF) ||
      !isInteger(value.speed, 0, 0xFFFF) ||
      !isInteger(value.timestamp, 0, 0xFFFFFFFF) ||
      (value.lastReceivedTimestampMs !== undefined &&
        value.lastReceivedTimestampMs !== null &&
        !isInteger(value.lastReceivedTimestampMs, 0, Number.MAX_SAFE_INTEGER)) ||
      !isInteger(value.lastGpsMeasurementTimestamp, 0, 0xFFFFFFFF) ||
      !isFiniteNullableNumber(value.displacement) ||
      !isInteger(value.lastSequence, 0, 0xFFFF) ||
      !isInteger(value.packetsReceived, 0, 0xFFFFFFFF) ||
      !isInteger(value.packetsLost, 0, 0xFFFFFFFF) ||
      !isFiniteNullableNumber(value.pdr) ||
      typeof value.pdrAvailable !== 'boolean') {
    return null;
  }

  return {
    nodeId: value.nodeId,
    lastSeen: value.lastSeen,
    rssi: value.rssi,
    snr: value.snr,
    latitude: value.latitude,
    longitude: value.longitude,
    heading: value.heading,
    speed: value.speed,
    timestamp: value.timestamp,
    lastReceivedTimestampMs:
      isInteger(value.lastReceivedTimestampMs, 1, Number.MAX_SAFE_INTEGER)
        ? value.lastReceivedTimestampMs
        : null,
    lastGpsMeasurementTimestamp: value.lastGpsMeasurementTimestamp,
    displacement: value.displacement,
    lastSequence: value.lastSequence,
    packetsReceived: value.packetsReceived,
    packetsLost: value.packetsLost,
    pdr: value.pdr,
    pdrAvailable: value.pdrAvailable,
  };
}

function parseNeighbour(value: unknown): NeighbourEntry | null {
  const raw = parseRawNeighbour(value);
  if (!raw) return null;

  const nodeID = raw.nodeId.toUpperCase().split(':').map((byte) => Number.parseInt(byte, 16));
  if (nodeID.length !== 6) return null;

  return {
    nodeID: nodeID as NeighbourEntry['nodeID'],
    lastSeen: raw.lastSeen,
    RSSI: raw.rssi,
    SNR: raw.snr,
    latitude: raw.latitude,
    longitude: raw.longitude,
    heading: raw.heading,
    speed: raw.speed,
    timestamp: raw.timestamp,
    lastReceivedTimestampMs: raw.lastReceivedTimestampMs,
    lastGpsMeasurementTimestamp: raw.lastGpsMeasurementTimestamp,
    displacement: raw.displacement,
    lastSequence: raw.lastSequence,
    packetsReceived: raw.packetsReceived,
    packetsLost: raw.packetsLost,
    pdr: raw.pdr,
    pdrAvailable: raw.pdrAvailable,
  };
}

export function parseNeighbourSnapshot(body: string): NeighbourEntry[] {
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    throw new Error('ESP32 returned invalid JSON.');
  }

  if (!isRecord(value) ||
      value.success !== true ||
      value.complete !== true ||
      !isInteger(value.count, 0, MAX_NEIGHBOURS) ||
      !Array.isArray(value.neighbours) ||
      value.neighbours.length !== value.count) {
    throw new Error('ESP32 response was not a complete neighbour snapshot.');
  }

  const entries = value.neighbours.map(parseNeighbour);
  if (!entries.every((entry): entry is NeighbourEntry => entry !== null)) {
    throw new Error('ESP32 snapshot contains an invalid neighbour entry.');
  }

  const identifiers = new Set(entries.map((entry) => formatNodeId(entry.nodeID)));
  if (identifiers.size !== entries.length) {
    throw new Error('ESP32 snapshot contains duplicate NodeIDs.');
  }
  return entries;
}

export function formatNodeId(nodeID: NeighbourEntry['nodeID']): string {
  return nodeID.map((byte) => byte.toString(16).padStart(2, '0')).join(':').toUpperCase();
}

export function reconcileNeighbourSnapshot(
  previous: NeighbourEntry[],
  incoming: NeighbourEntry[],
): NeighbourEntry[] {
  const previousById = new Map(previous.map((entry) => [formatNodeId(entry.nodeID), entry]));
  const next = incoming.map((entry) => {
    const existing = previousById.get(formatNodeId(entry.nodeID));
    return existing && areEntriesEqual(existing, entry) ? existing : entry;
  });
  return next.length === previous.length &&
    next.every((entry, index) => entry === previous[index])
    ? previous
    : next;
}

function areEntriesEqual(left: NeighbourEntry, right: NeighbourEntry): boolean {
  return left.lastSeen === right.lastSeen &&
    left.RSSI === right.RSSI &&
    left.SNR === right.SNR &&
    left.latitude === right.latitude &&
    left.longitude === right.longitude &&
    left.heading === right.heading &&
    left.speed === right.speed &&
    left.timestamp === right.timestamp &&
    left.lastReceivedTimestampMs === right.lastReceivedTimestampMs &&
    left.lastGpsMeasurementTimestamp === right.lastGpsMeasurementTimestamp &&
    left.displacement === right.displacement &&
    left.lastSequence === right.lastSequence &&
    left.packetsReceived === right.packetsReceived &&
    left.packetsLost === right.packetsLost &&
    left.pdr === right.pdr &&
    left.pdrAvailable === right.pdrAvailable;
}
