export const TILE_GAP = 6;
const MIN_TILE_WIDTH = 60;

/** How many tiles share each tile's row, so every row fills the width and rows differ by at most one. */
export function tileRowSizes(count: number, width: number): number[] {
  const perRow = Math.max(1, Math.floor((width + TILE_GAP) / (MIN_TILE_WIDTH + TILE_GAP)));
  const rows = Math.ceil(count / perRow);
  return Array.from({ length: rows }, (_, row) =>
    Math.floor((count + rows - 1 - row) / rows),
  ).flatMap((size) => Array.from({ length: size }, () => size));
}
