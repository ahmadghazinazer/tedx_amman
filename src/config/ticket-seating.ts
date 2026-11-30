type Seat = { x: number; y: number };

// The supplied 1400 × 1050 plan has mirrored elliptical rows around (700, 370).
// The angle ranges leave room for the aisles and the labels printed on the plan.
function seatRow(radiusX: number, radiusY: number, start: number, end: number, step: number): Seat[] {
  const seats: Seat[] = [];
  for (let angle = start; angle <= end; angle += step) {
    const radians = angle * Math.PI / 180;
    const offset = Math.round(radiusX * Math.cos(radians));
    const y = Math.round(370 + radiusY * Math.sin(radians));
    seats.push({ x: 700 - offset, y });
    if (offset) seats.push({ x: 700 + offset, y });
  }
  return seats.sort((a, b) => a.x - b.x);
}

const orchestra = [
  ...seatRow(168, 183, 6, 86, 8),
  ...seatRow(205, 228, 6, 54, 8),
];

export type SeatingZone = { seats: Seat[] };

export const seatingZones: Record<string, SeatingZone> = {
  'Class C Maxima': {
    seats: [...seatRow(418, 454, 6, 90, 7), ...seatRow(465, 520, 6, 90, 7)],
  },
  'Class B Media': {
    seats: [...seatRow(279, 307, 6, 36, 6), ...seatRow(334, 345, 6, 42, 6)],
  },
  'Class A Prima': {
    seats: [...seatRow(285, 310, 50, 90, 8), ...seatRow(320, 372, 50, 90, 8)],
  },
  'Orchestra Class (VIP)': {
    seats: orchestra,
  },
  'Networking Class + Luxury Dinner': {
    seats: orchestra,
  },
};
