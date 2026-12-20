import { neighbours, type NeighbourEntry } from './data';

// Friendly labels stay local to this app session and are never part of a beacon/message payload.
const customNamesByMac = new Map<string, string>();

export function getUniqueNeighbours() {
  return [...new Map(neighbours.map((neighbour) => [formatNeighbourMac(neighbour.nodeID), neighbour])).values()];
}

export function formatNeighbourMac(nodeID: NeighbourEntry['nodeID']) {
  return nodeID.map((byte) => byte.toString(16).padStart(2, '0')).join(':').toUpperCase();
}

export function findNeighbourByMac(mac: string | undefined) {
  if (!mac) return undefined;
  const target = mac.toUpperCase();
  return getUniqueNeighbours().find((neighbour) => formatNeighbourMac(neighbour.nodeID) === target);
}

export function getNeighbourName(neighbour: NeighbourEntry, index: number) {
  const mac = formatNeighbourMac(neighbour.nodeID);
  return customNamesByMac.get(mac) ?? neighbour.defaultName ?? `Node${String(index + 1).padStart(3, '0')}`;
}

export function saveNeighbourName(mac: string, name: string | null) {
  const key = mac.toUpperCase();
  if (name === null) customNamesByMac.delete(key);
  else customNamesByMac.set(key, name);
}

export function getNeighbourIndex(mac: string | undefined) {
  if (!mac) return -1;
  const target = mac.toUpperCase();
  return getUniqueNeighbours().findIndex((neighbour) => formatNeighbourMac(neighbour.nodeID) === target);
}
