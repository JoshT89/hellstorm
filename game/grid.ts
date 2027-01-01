import type {Point} from './data';

export type Grid = {
  readonly cols: number;
  readonly rows: number;
  readonly spacing: number;
  readonly ox: number;
  readonly oy: number;
  readonly roadWidth: number;
  readonly cornerRadius: number;
  readonly padScale: number;
  readonly sites: Point[];
  adjacent(index: number): number[];
  square(index: number): string;
};

export function createGrid(
  cols: number,
  rows: number,
  spacing: number,
  ox: number,
  oy: number,
  roadWidth: number,
  cornerRadius: number,
  padScale: number
): Grid {
  const sites: Point[] = Array.from({length: cols * rows}, (_, i) => ({
    x: ox + spacing * (i % cols),
    y: oy + spacing * Math.floor(i / cols)
  }));
  const neighbours: number[][] = sites.map((_, i) => {
    const list: number[] = [];
    if (i % cols !== cols - 1) list.push(i + 1);
    if (i >= cols) list.push(i - cols);
    if (i + cols < sites.length) list.push(i + cols);
    if (i % cols !== 0) list.push(i - 1);
    return list;
  });
  return {
    cols,
    rows,
    spacing,
    ox,
    oy,
    roadWidth,
    cornerRadius,
    padScale,
    sites,
    adjacent: (i: number) => neighbours[i]?.slice() ?? [],
    square: (i: number) => String.fromCharCode(65 + (i % cols)) + (1 + Math.floor(i / cols))
  };
}

// Standard 10×5 grid (exact original geometry — 100% compatible with existing tests & saves).
export const STANDARD_GRID = createGrid(10, 5, 136, 180, 198, 77, 36, 1);

// High-density 14×8 Divine Purge tactical grid (112 smaller tiles, sleeker road, huge maze canvas!).
export const PURGE_GRID = createGrid(14, 8, 96, 204, 134, 52, 24, 0.78);
