/**
 * Does the work that follows a failure, such as recording it. When that work fails too, both are
 * raised together as an AggregateError, the first failure first, so the second cannot hide it.
 * When the work succeeds this raises nothing: the caller still raises the first failure itself.
 */
export async function keepingTheFirstFailure(
  firstFailure: unknown,
  workAfterIt: () => Promise<void>,
): Promise<void> {
  try {
    await workAfterIt();
  } catch (secondFailure) {
    throw new AggregateError(
      [firstFailure, secondFailure],
      `${String(firstFailure)} What followed it also failed: ${String(secondFailure)}`,
    );
  }
}
