/**
 * The MCP SDK's own diagnostics reach the structured stderr log, never
 * `console`. Since MCP SDK 2.5.0 `McpServer` takes a `logger` option whose
 * default is `console`, and `console.debug` writes to stdout, the JSON-RPC
 * channel of a stdio server. The real server factory is driven here: an invalid
 * tool name makes the SDK warn, and the warning must arrive through `sdkLogger`.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { McpServer } from '@modelcontextprotocol/server';
import { captureStderr } from '../support/fixtures.js';

const { FluentMcpServer } = await import('../../src/server/fluentMCPServer.js');
const { sdkLogger } = await import('../../src/utils/logger.js');

/** The per-connection server the stdio entry builds (`buildServer` is private). */
function buildServer(): McpServer {
  return (new FluentMcpServer() as unknown as { buildServer(): McpServer }).buildServer();
}

describe('MCP SDK diagnostics', () => {
  it('route an SDK warning to the structured stderr log, not to console', (t) => {
    const server = buildServer();
    const consoleWarn = t.mock.method(console, 'warn', () => undefined);
    const consoleDebug = t.mock.method(console, 'debug', () => undefined);
    const stderr = captureStderr(t);

    server.registerTool('bad tool name!', { description: 'x' }, async () => ({ content: [] }));

    const warnings = stderr.filter((line) => line.includes('[WARNING]: Tool name validation warning for "bad tool name!"'));
    assert.equal(warnings.length, 1, `expected one structured warning, got: ${JSON.stringify(stderr)}`);
    assert.equal(consoleWarn.mock.callCount(), 0);
    assert.equal(consoleDebug.mock.callCount(), 0);
  });

  it('formats printf-style arguments into one stderr line per call', (t) => {
    const stderr = captureStderr(t);
    sdkLogger.warn('%s has %d issues', 'tool', 2);
    assert.equal(stderr.length, 1);
    assert.match(stderr[0], /\[WARNING\]: tool has 2 issues \{\}\n$/);
  });
});
