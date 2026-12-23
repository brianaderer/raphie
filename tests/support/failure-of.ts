/** The error a promise rejects with. Raises if the promise fulfils instead. */
export async function failureOf(expectedToReject: Promise<unknown>): Promise<unknown> {
  return expectedToReject.then(
    () => {
      throw new Error("the promise fulfilled, and was expected to reject");
    },
    (error) => error,
  );
}
