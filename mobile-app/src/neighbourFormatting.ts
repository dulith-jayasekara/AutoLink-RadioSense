import type { NeighbourEntry } from './data';

export function formatLastBeacon(entry: NeighbourEntry) {
  const timestamp = entry.lastReceivedTimestampMs;
  if (typeof timestamp === 'number' && Number.isSafeInteger(timestamp) && timestamp > 0) {
    const date = new Date(timestamp);
    if (!Number.isNaN(date.getTime())) {
      return [
        `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getFullYear()).padStart(4, '0')}`,
        `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`,
      ].join(', ');
    }
  }

  return 'Unavailable';
}
