/**
 * Expects a write transaction to revert and throws if it succeeds.
 */
export async function expectRevert(
  fn: () => Promise<unknown>,
  label: string,
) {
  try {
    const result = await fn();

    if (
      result &&
      typeof result === "object" &&
      "wait" in result &&
      typeof (result as { wait?: unknown }).wait === "function"
    ) {
      await (result as { wait: () => Promise<unknown> }).wait();
    }

    throw new Error(`expected revert: ${label}`);
  } catch (error) {
    const message = String(error);
    if (message.includes(`expected revert: ${label}`)) {
      throw error;
    }
  }
}
