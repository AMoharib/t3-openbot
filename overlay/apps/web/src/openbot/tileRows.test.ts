import { expect, it } from "vite-plus/test";

import { tileRowSizes } from "./tileRows";

it("fills every row evenly", () => {
  expect(tileRowSizes(4, 300)).toEqual([4, 4, 4, 4]);
  expect(tileRowSizes(5, 300)).toEqual([3, 3, 3, 2, 2]);
  expect(tileRowSizes(9, 300)).toEqual(Array(9).fill(3));
  expect(tileRowSizes(5, 500)).toEqual([5, 5, 5, 5, 5]);
  expect(tileRowSizes(2, 0)).toEqual([1, 1]);
  expect(tileRowSizes(0, 300)).toEqual([]);
});
