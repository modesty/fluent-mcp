/**
 * Tests for `fluent_transform` against the SDK v4.13.6 `now-sdk transform`
 * builder (`sdk-cli/dist/command/transform`): its three modes, the yargs
 * `.check()`/`.conflicts()` rules mirrored up front, and the `force`/`format`
 * flags the CLI has declared since before 4.11.2 but the tool never exposed.
 */
import { beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { hasOption } from '../support/argv.js';
import { assertCalledTimes, assertNotCalled } from '../support/mockAssertions.js';
import { configFixture, loggerFixture, processorFixture, SDK_BIN, sdkCliFixture, sessionFixture, tempProjectDir, type MockProcessor } from '../support/fixtures.js';
import { assertFailed } from '../support/results.js';

const WORKING_DIR = tempProjectDir('working-dir');
const PROJECT_DIR = tempProjectDir('project');

mock.module('../../src/utils/logger.js', loggerFixture().mockOptions);
mock.module('../../src/config.js', configFixture().mockOptions);
mock.module('../../src/utils/sdkCli.js', sdkCliFixture().mockOptions);
// Session replacement: no alias is held, so an instance pull must go through the
// lazy auth-discovery hook the command is constructed with.
mock.module('../../src/utils/sessionManager.js', sessionFixture({ workingDirectory: WORKING_DIR }).mockOptions);

const { TransformCommand } = await import('../../src/tools/commands/index.js');

/** Asserts every expected token appears in argv (order-insensitive). */
function assertContainsAll(actual: readonly string[], expected: readonly string[]): void {
  for (const token of expected) {
    assert.ok(actual.includes(token), `expected argv to contain ${JSON.stringify(token)}; received ${JSON.stringify(actual)}`);
  }
}

describe('TransformCommand (SDK v4.13.6 transform)', () => {
  let mockProcessor: MockProcessor;
  let ensureAuth: ReturnType<typeof mock.fn<() => Promise<void>>>;
  let command: InstanceType<typeof TransformCommand>;

  const argvOf = (call = 0): string[] => mockProcessor.process.mock.calls[call].arguments[1];

  beforeEach(() => {
    mockProcessor = processorFixture();
    ensureAuth = mock.fn<() => Promise<void>>(async () => undefined);
    command = new TransformCommand(mockProcessor, ensureAuth);
  });

  describe('modes', () => {
    it('full-application pull maps auth and runs lazy auth discovery', async () => {
      await command.execute({ workingDirectory: PROJECT_DIR });
      assertCalledTimes(ensureAuth, 1);
      assert.equal(argvOf()[0], SDK_BIN);
      assert.equal(argvOf()[1], 'transform');
    });

    it('an explicit alias on an instance pull is forwarded without discovery', async () => {
      await command.execute({ workingDirectory: PROJECT_DIR, auth: 'dev' });
      assertNotCalled(ensureAuth);
      assertContainsAll(argvOf(), ['--auth=dev']);
    });

    it('a from transform is offline: no auth flag and no discovery', async () => {
      await command.execute({ workingDirectory: PROJECT_DIR, from: 'metadata/update' });
      assertNotCalled(ensureAuth);
      assertContainsAll(argvOf(), ['--from=metadata/update']);
      assert.ok(!hasOption(argvOf(), '--auth'));
    });

    it('table with id pulls one record from the instance', async () => {
      await command.execute({ workingDirectory: PROJECT_DIR, auth: 'dev', table: 'sys_script', id: 'abc123' });
      assertContainsAll(argvOf(), ['--table=sys_script', '--id=abc123', '--auth=dev']);
    });

    it('table with id accepts both instance waits, since SDK v4.14.3 sends every request through the connector', async () => {
      await command.execute({
        workingDirectory: PROJECT_DIR, auth: 'dev', table: 'sys_script', id: 'abc123',
        timeoutSeconds: 300, connectTimeoutSeconds: 30,
      });
      assertContainsAll(argvOf(), ['--timeout=300', '--connect-timeout=30']);
    });

    it('table without from still maps auth, because only --from marks the CLI run offline', async () => {
      await command.execute({ workingDirectory: PROJECT_DIR, table: 'sys_script' });
      assertCalledTimes(ensureAuth, 1);
      assertContainsAll(argvOf(), ['--table=sys_script']);
    });

    it('table with from narrows a local transform without auth', async () => {
      await command.execute({ workingDirectory: PROJECT_DIR, from: 'metadata', table: 'sys_script,sys_script_include' });
      assertNotCalled(ensureAuth);
      assertContainsAll(argvOf(), ['--from=metadata', '--table=sys_script,sys_script_include']);
      assert.ok(!hasOption(argvOf(), '--auth'));
    });
  });

  describe('force and format flags', () => {
    it('force: true emits --force', async () => {
      await command.execute({ workingDirectory: PROJECT_DIR, from: 'metadata', table: 'sys_script', force: true });
      assert.ok(argvOf().includes('--force'));
    });

    it('force: false emits nothing (CLI default false)', async () => {
      await command.execute({ workingDirectory: PROJECT_DIR, from: 'metadata', force: false });
      assert.ok(!argvOf().includes('--force'));
    });

    it('format: false emits the yargs negation --no-format', async () => {
      await command.execute({ workingDirectory: PROJECT_DIR, from: 'metadata', format: false });
      assert.ok(argvOf().includes('--no-format'));
      assert.ok(!argvOf().includes('--format'));
    });

    it('format omitted leaves the CLI default (true) in place', async () => {
      await command.execute({ workingDirectory: PROJECT_DIR, from: 'metadata' });
      assert.equal(argvOf().some((token) => token.endsWith('format')), false);
    });
  });

  describe('CLI combination rules, rejected before spawning', () => {
    for (const [label, args, message] of [
      ['from + auth', { from: 'metadata', auth: 'dev' }, "Arguments 'from' and 'auth' cannot be combined"],
      ['id without table', { auth: 'dev', id: 'abc123' }, "Argument 'id' requires 'table'"],
      ['from + id', { from: 'metadata', table: 'sys_script', id: 'abc123' }, "Arguments 'from' and 'id' cannot be combined"],
      ['force without table', { from: 'metadata', force: true }, "Argument 'force' requires 'table'"],
    ] as const) {
      it(label, async () => {
        assertFailed(await command.execute({ workingDirectory: PROJECT_DIR, ...args }), message);
        assertNotCalled(ensureAuth);
        assertNotCalled(mockProcessor.process);
      });
    }

    // The CLI builds no connector for --from and never sends a request through it
    // for --table without --id, so both waits would be silent no-ops there.
    for (const wait of ['timeoutSeconds', 'connectTimeoutSeconds'] as const) {
      for (const [mode, args] of [
        ['a from transform', { from: 'metadata' }],
        ['table without id', { auth: 'dev', table: 'sys_script' }],
      ] as const) {
        it(`${wait} with ${mode}`, async () => {
          assertFailed(
            await command.execute({ workingDirectory: PROJECT_DIR, ...args, [wait]: 60 }),
            `Argument '${wait}' applies only to a transform that reads from the instance`
          );
          assertNotCalled(ensureAuth);
          assertNotCalled(mockProcessor.process);
        });
      }
    }

    it('treats an empty-string from as absent, matching the flag map', async () => {
      await command.execute({ workingDirectory: PROJECT_DIR, from: '', auth: 'dev' });
      assertContainsAll(argvOf(), ['--auth=dev']);
      assert.ok(!hasOption(argvOf(), '--from'));
    });
  });
});
