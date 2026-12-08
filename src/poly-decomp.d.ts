declare module 'poly-decomp' {
  interface Decomp {
    quickDecomp(polygon: Array<[number, number]>): Array<Array<[number, number]>>;
    decomp(polygon: Array<[number, number]>): Array<Array<[number, number]>>;
    isSimple(polygon: Array<[number, number]>): boolean;
    isConvex(polygon: Array<[number, number]>): boolean;
    makeCCW(polygon: Array<[number, number]>): void;
    removeCollinearPoints(polygon: Array<[number, number]>, thresholdAngle: number): number;
  }
  const decomp: Decomp;
  export default decomp;
}
