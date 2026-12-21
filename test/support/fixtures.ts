/**
 * Shared native-runner fixtures.
 *
 * Nothing here is global: every suite opts in explicitly, so each file
 * shows its real/mock boundary.
 *
 * Every fixture returns its mock handles plus `mockOptions`, the descriptor for
 * mock.module(). A test file registers the descriptor before importing the module
 * under test, because native module mocks apply only to imports made afterward:
 *
 *   const config = configFixture({ name: 'x' });
 *   mock.module('../../src/config.js', config.mockOptions);
 *   const { ResourceCatalog } = await import('../../src/res/resourceCatalog.js');
 */
import { mock } from 'node:test';
import type { TestContext } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { CommandProcessor, CommandResult } from '../../src/utils/types.js';

/** Mirrors src/utils/logger.ts LogLevel values (string enum). */
const LOG_LEVEL = {
  DEBUG: 'debug',
  INFO: 'info',
  NOTICE: 'notice',
  WARNING: 'warning',
  WARN: 'warning',
  ERROR: 'error',
  CRITICAL: 'critical',
  ALERT: 'alert',
  EMERGENCY: 'emergency',
} as const;

/** Default configuration values used by configFixture(). */
export const TEST_CONFIG = {
  name: 'test',
  version: '0.0.0',
  description: 'Test description',
  logLevel: 'info',
  resourcePaths: {
    spec: '/test/res/spec',
    snippet: '/test/res/snippet',
    instruct: '/test/res/instruct',
  },
  servicenowSdk: {
    commandTimeoutMs: 30000,
  },
};

/**
 * Logger replacement for the default `logger` export and the named `sdkLogger`
 * (the MCP SDK's diagnostics sink). Every level is a mock.fn so tests can
 * assert on calls.
 */
export function loggerFixture() {
  const logger = {
    debug: mock.fn(),
    info: mock.fn(),
    notice: mock.fn(),
    warn: mock.fn(),
    error: mock.fn(),
  };
  const sdkLogger = { debug: mock.fn(), warn: mock.fn() };
  return {
    logger,
    sdkLogger,
    mockOptions: {
      defaultExport: logger,
      namedExports: { LogLevel: LOG_LEVEL, sdkLogger },
    },
  };
}

/**
 * Config replacement with the TEST_CONFIG defaults.
 * @param overrides top-level TEST_CONFIG fields to replace
 */
export function configFixture(overrides: Partial<typeof TEST_CONFIG> = {}) {
  const config = { ...TEST_CONFIG, ...overrides };
  const getConfig = mock.fn(() => config);
  const getProjectRootPath = mock.fn(() => '/test');
  const findMissingResourcePaths = mock.fn((_config: unknown): string[] => []);
  return {
    getConfig,
    getProjectRootPath,
    findMissingResourcePaths,
    mockOptions: {
      namedExports: { getConfig, getProjectRootPath, findMissingResourcePaths },
    },
  };
}

/** The bundled CLI entry {@link sdkCliFixture} resolves: the first argv entry of every SDK command. */
export const SDK_BIN = '/test/node_modules/@servicenow/sdk/bin/index.js';

/**
 * SDK CLI resolution replacement. Resolves to a deterministic invocation so
 * command tests assert stable argv. Production resolution is covered by the
 * sdkCli suite, which must not register this fixture.
 */
export function sdkCliFixture() {
  const resolveSdkCli = mock.fn(() => ({
    command: process.execPath,
    baseArgs: [SDK_BIN],
  }));
  const resetSdkCliCache = mock.fn();
  return {
    resolveSdkCli,
    resetSdkCliCache,
    mockOptions: {
      namedExports: { resolveSdkCli, resetSdkCliCache },
    },
  };
}

/**
 * SessionManager replacement: `getInstance()` always returns one session whose
 * methods are all mock.fn, so a test re-points a getter with
 * `session.getAuthAlias.mock.mockImplementation(...)`.
 * @param defaults What the getters return until a test changes them
 */
export function sessionFixture(defaults: { workingDirectory?: string; authAlias?: string } = {}) {
  const session = {
    getWorkingDirectory: mock.fn((): string | undefined => defaults.workingDirectory),
    setWorkingDirectory: mock.fn((_directory: string): void => undefined),
    getAuthAlias: mock.fn((): string | undefined => defaults.authAlias),
    setAuthAlias: mock.fn((_alias: string): void => undefined),
    getAuthValidationResult: mock.fn((): unknown => undefined),
    setAuthValidationResult: mock.fn((_result: unknown): void => undefined),
  };
  const getInstance = mock.fn(() => session);
  return {
    session,
    getInstance,
    mockOptions: { namedExports: { SessionManager: { getInstance } } },
  };
}

/** A command processor whose `process` is a native mock (see {@link processorFixture}). */
export type MockProcessor = { process: ReturnType<typeof mock.fn<CommandProcessor['process']>> };

/**
 * A command processor that records each call and resolves to a copy of
 * `result`, so a command that edits its result cannot change the next one.
 * @param result What every call returns (default: a successful run printing "ok")
 */
export function processorFixture(result: CommandResult = { success: true, output: 'ok', exitCode: 0 }): MockProcessor {
  return { process: mock.fn<CommandProcessor['process']>(async () => ({ ...result })) };
}

/**
 * Sets environment variables for the duration of a test and returns a function
 * that restores the previous values. `undefined` removes a variable.
 */
export function withEnvironment(overrides: Record<string, string | undefined>): () => void {
  const previous = new Map<string, string | undefined>();
  for (const [name, value] of Object.entries(overrides)) {
    previous.set(name, process.env[name]);
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  return () => {
    for (const [name, value] of previous) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  };
}

/**
 * Captures process.stderr writes for the current test. The spy is created on the
 * test's own mock tracker, so it is restored automatically when the test ends.
 */
export function captureStderr(t: TestContext): string[] {
  const chunks: string[] = [];
  t.mock.method(process.stderr, 'write', (chunk: string | Uint8Array) => {
    chunks.push(String(chunk));
    return true;
  });
  return chunks;
}

let projectRoot: string | undefined;

/**
 * A real, empty directory for a command to resolve as its Fluent project. A
 * project directory must exist (`resolveProjectDirectory` resolves it with
 * realpath), so a suite whose processor is mocked still needs a real one. The
 * returned path is canonical, so it equals the cwd the command hands its
 * processor. All of them live under one temp root per test process, removed
 * when the process exits.
 * @param name A label for the directory, unique within the test file
 */
export function tempProjectDir(name: string): string {
  if (!projectRoot) {
    const created = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'fluent-test-project-')));
    process.once('exit', () => fs.rmSync(created, { recursive: true, force: true }));
    projectRoot = created;
  }
  const directory = path.join(projectRoot, name);
  fs.mkdirSync(directory, { recursive: true });
  return directory;
}
