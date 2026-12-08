export interface Point {
  x: number;
  y: number;
}

/** A finished stroke. `closed` is true when the magnet snapped it shut. */
export interface Shape {
  points: Point[];
  closed: boolean;
}
