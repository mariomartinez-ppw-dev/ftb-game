export type ShapeKind = 'rectangle' | 'circle' | 'triangle' | 'freeform' | 'merged';

/** Resampled point-by-point animation from the drawn stroke to the canonical shape. */
export interface Morph {
  from: Point[];
  to: Point[];
  start: number;
  duration: number;
}

export interface Shape {
  points: Point[];
  closed: boolean;
  kind: ShapeKind;
  morph?: Morph;
}

export interface Point {
  x: number;
  y: number;
}
