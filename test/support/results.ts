/**
 * Assertions on a command's `CommandResult`.
 */
import assert from 'node:assert/strict';
import type { CommandResult } from '../../src/utils/types.js';

/**
 * Asserts the failed result (exit 1) a command returns for a call it rejects,
 * whose error message matches `expected`: a pattern, or text it contains.
 */
export function assertFailed(result: CommandResult, expected: RegExp | string): void {
  assert.equal(result.success, false, `expected a failed result, got output ${JSON.stringify(result.output)}`);
  assert.equal(result.exitCode, 1);
  const message = result.error?.message ?? '';
  if (typeof expected === 'string') {
    assert.ok(message.includes(expected), `expected "${message}" to include "${expected}"`);
  } else {
    assert.match(message, expected);
  }
}
