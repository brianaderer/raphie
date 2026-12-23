/**
 * The cosine of the angle between two vectors: 1 when they point the same way, 0 at right
 * angles, minus 1 when opposite (plans/15-smoke-and-evals.md, The scores). Every score the
 * suite and the guards compute is one of these, or a difference of two.
 */

export class VectorLengthsDifferError extends Error {
  constructor(firstLength: number, secondLength: number) {
    super(
      `Vectors of ${firstLength} and ${secondLength} numbers cannot be compared; they come from different models or settings.`,
    );
    this.name = "VectorLengthsDifferError";
  }
}

/** A vector of zero length points in no direction, so no angle can be measured to it. */
export class ZeroVectorError extends Error {
  constructor() {
    super("A vector of zero length has no direction, so it has no similarity to another.");
    this.name = "ZeroVectorError";
  }
}

export function cosineSimilarity(first: readonly number[], second: readonly number[]): number {
  if (first.length !== second.length) {
    throw new VectorLengthsDifferError(first.length, second.length);
  }
  const lengths = lengthOf(first) * lengthOf(second);
  if (lengths === 0) throw new ZeroVectorError();
  return dotProduct(first, second) / lengths;
}

function dotProduct(first: readonly number[], second: readonly number[]): number {
  return first.reduce((sum, value, index) => sum + value * (second[index] ?? 0), 0);
}

function lengthOf(vector: readonly number[]): number {
  return Math.sqrt(dotProduct(vector, vector));
}
