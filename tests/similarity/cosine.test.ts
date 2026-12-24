import { describe, expect, test } from "vitest";
import {
  cosineSimilarity,
  VectorLengthsDifferError,
  ZeroVectorError,
} from "../../src/similarity/cosine.ts";

describe("the cosine similarity of two vectors", () => {
  test("is 1 for two equal vectors", () => {
    expect(cosineSimilarity([0.3, -1.2, 4], [0.3, -1.2, 4])).toBeCloseTo(1, 12);
  });

  test("is 1 for two vectors in the same direction, whatever their lengths", () => {
    expect(cosineSimilarity([1, 2, 3], [10, 20, 30])).toBeCloseTo(1, 12);
  });

  test("is 0 for two vectors at right angles", () => {
    expect(cosineSimilarity([1, 0], [0, 5])).toBeCloseTo(0, 12);
  });

  test("is minus 1 for two opposite vectors", () => {
    expect(cosineSimilarity([2, -3, 1], [-2, 3, -1])).toBeCloseTo(-1, 12);
  });

  test("is the dot product over the product of the lengths", () => {
    // (1·4 + 2·5 + 3·6) / (√14 · √77) = 32 / √1078
    expect(cosineSimilarity([1, 2, 3], [4, 5, 6])).toBeCloseTo(32 / Math.sqrt(1078), 12);
  });

  test("refuses two vectors of different lengths, rather than comparing them", () => {
    expect(() => cosineSimilarity([1, 2, 3], [1, 2])).toThrow(VectorLengthsDifferError);
  });

  test("refuses a zero vector, which has no direction", () => {
    expect(() => cosineSimilarity([0, 0, 0], [1, 2, 3])).toThrow(ZeroVectorError);
    expect(() => cosineSimilarity([1, 2, 3], [0, 0, 0])).toThrow(ZeroVectorError);
  });

  test("refuses two empty vectors as having no direction", () => {
    expect(() => cosineSimilarity([], [])).toThrow(ZeroVectorError);
  });
});
