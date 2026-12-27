import { expect, it } from 'vitest';
import { cropOffset } from './notebook-export';

it('centers a marked detail and keeps edge crops inside the image', () => {
  expect(cropOffset(200, 40, 0.6)).toBe(100);
  expect(cropOffset(200, 40, 0)).toBe(0);
  expect(cropOffset(200, 40, 1)).toBe(160);
  expect(cropOffset(40, 40, 0.7)).toBe(0);
});
