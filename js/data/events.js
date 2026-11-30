export const EVENTS = [
  { id: '333', name: '3×3×3', short: '3×3', size: 3, isNxN: true, inspection: true },
  { id: '222', name: '2×2×2', short: '2×2', size: 2, isNxN: true, inspection: true },
  { id: '444', name: '4×4×4', short: '4×4', size: 4, isNxN: true, inspection: true },
  { id: '555', name: '5×5×5', short: '5×5', size: 5, isNxN: true, inspection: true },
  { id: '666', name: '6×6×6', short: '6×6', size: 6, isNxN: true, inspection: true },
  { id: '777', name: '7×7×7', short: '7×7', size: 7, isNxN: true, inspection: true },
  { id: '333oh', name: '3×3 một tay (OH)', short: '3×3 OH', size: 3, isNxN: true, inspection: true },
  { id: '333bf', name: '3×3 bịt mắt (BLD)', short: '3BLD', size: 3, isNxN: true, inspection: false },
  { id: '333fm', name: '3×3 ít bước (FMC)', short: 'FMC', size: 3, isNxN: true, inspection: false },
  { id: 'pyram', name: 'Pyraminx', short: 'Pyra', size: 0, isNxN: false, inspection: true },
  { id: 'skewb', name: 'Skewb', short: 'Skewb', size: 0, isNxN: false, inspection: true },
  { id: 'minx', name: 'Megaminx', short: 'Mega', size: 0, isNxN: false, inspection: true },
  { id: 'clock', name: 'Clock', short: 'Clock', size: 0, isNxN: false, inspection: true },
  { id: 'sq1', name: 'Square-1', short: 'SQ-1', size: 0, isNxN: false, inspection: true },
  { id: '444bf', name: '4×4 bịt mắt', short: '4BLD', size: 4, isNxN: true, inspection: false },
  { id: '555bf', name: '5×5 bịt mắt', short: '5BLD', size: 5, isNxN: true, inspection: false },
  { id: '333mbf', name: '3×3 nhiều khối (MBLD)', short: 'MBLD', size: 3, isNxN: true, inspection: false }
];

export function getEvent(id) {
  return EVENTS.find((e) => e.id === id) || EVENTS[0];
}
