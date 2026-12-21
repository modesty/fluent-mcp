/**
 * A thrown value is `unknown` to TypeScript: these read it as an Error.
 */

/** An Error as it is; any other thrown value as an Error with its string. */
export function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

/** The message of a thrown value. */
export function errorMessage(error: unknown): string {
  return toError(error).message;
}
