/**
 * Tests for `fluent_move_records` (`now-sdk move`, public since SDK v4.15.0):
 * the `sysIds` domain, one `--ids=<sys_id>` entry per id (checked
 * against the CLI's own `move` builder), the auth gate, and the outcome read
 * from the CLI's report (the CLI exits 0 when nothing or only part moved). The
 * outputs are the CLI's own lines, recorded from runs against a Brazil
 * instance. The instance waits are covered with download/transform in
 * responseTimeout.test.ts.
 */
import path from 'node:path';
import { createRequire } from 'node:module';
import { beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { hasOption } from '../support/argv.js';
import { assertCalledTimes, assertNotCalled } from '../support/mockAssertions.js';
import type { CommandResult } from '../../src/utils/types.js';
import { configFixture, loggerFixture, processorFixture, sdkCliFixture, sessionFixture, tempProjectDir, type MockProcessor } from '../support/fixtures.js';
import { assertFailed } from '../support/results.js';

const PROJECT_DIR = tempProjectDir('move-project');

let validation: { status: string; message?: string; actionRequired?: string } | undefined;
const { session, mockOptions: sessionMockOptions } = sessionFixture({ workingDirectory: PROJECT_DIR });
session.getAuthValidationResult.mock.mockImplementation(() => validation);

mock.module('../../src/utils/logger.js', loggerFixture().mockOptions);
mock.module('../../src/config.js', configFixture().mockOptions);
mock.module('../../src/utils/sdkCli.js', sdkCliFixture().mockOptions);
mock.module('../../src/utils/sessionManager.js', sessionMockOptions);

const { MoveCommand, MAX_MOVE_IDS, parseSysIds } = await import('../../src/tools/commands/moveCommand.js');

const A = 'a'.repeat(32);
const B = 'B'.repeat(32);
const C = '0123456789abcdef0123456789ABCDEF';
const b = B.toLowerCase();
const c = C.toLowerCase();

/** The `ids` the bundled CLI's `move` builder parses from `argv` (its own yargs). */
function parseWithMoveBuilder(argv: readonly string[]): unknown {
  const fromHere = createRequire(import.meta.url);
  const fromSdk = createRequire(fromHere.resolve('@servicenow/sdk/core'));
  const cliEntry = fromSdk.resolve('@servicenow/sdk-cli');
  const fromCli = createRequire(cliEntry);
  const yargs = fromCli('yargs/yargs') as (args: readonly string[]) => any;
  const move = fromCli(path.join(path.dirname(cliEntry), 'command/move-to-app')) as { builder: (y: any) => any };
  return move.builder(yargs(argv).exitProcess(false)).parseSync().ids;
}

describe('MoveCommand (now-sdk move)', () => {
  let mockProcessor: MockProcessor;
  let ensureAuth: ReturnType<typeof mock.fn<() => Promise<void>>>;
  let command: InstanceType<typeof MoveCommand>;

  const argvOf = (): string[] => mockProcessor.process.mock.calls[0].arguments[1];
  const idsOf = (argv: readonly string[]): string[] =>
    argv.filter((arg) => arg.startsWith('--ids=')).map((arg) => arg.slice('--ids='.length));

  beforeEach(() => {
    validation = undefined;
    mockProcessor = processorFixture();
    ensureAuth = mock.fn<() => Promise<void>>(async () => undefined);
    command = new MoveCommand(mockProcessor, ensureAuth);
  });

  describe('argv', () => {
    it('runs move in the project with one --ids entry per sys_id', async () => {
      await command.execute({ sysIds: `${A},${B}`, auth: 'dev' });
      const [, argv, cwd] = mockProcessor.process.mock.calls[0].arguments;
      assert.equal(argv[1], 'move');
      assert.equal(cwd, PROJECT_DIR);
      assert.deepStrictEqual(idsOf(argv), [A, b]);
      assert.ok(argv.includes('--auth=dev'));
    });

    it('trims spaces around commas, lowercases, and drops repeated ids, keeping the given order', async () => {
      await command.execute({ sysIds: `${C} , ${A},${c}`, auth: 'dev' });
      assert.deepStrictEqual(idsOf(argvOf()), [c, A]);
      assert.deepStrictEqual(parseSysIds(`${C} , ${A},${c}`), [c, A]);
    });

    it('builds argv that the CLI move builder reads as the id array', async () => {
      await command.execute({ sysIds: `${A},${B},${C}`, auth: 'dev' });
      const flags = argvOf().filter((arg) => arg.startsWith('--ids='));
      assert.deepStrictEqual(parseWithMoveBuilder(flags), [A, b, c]);
      // Negative control: one comma-joined value stays a single (invalid) sys_id.
      assert.deepStrictEqual(parseWithMoveBuilder([`--ids=${A},${B}`]), [`${A},${B}`]);
    });

    it('forwards debug and omits unset waits', async () => {
      await command.execute({ sysIds: A, auth: 'dev', debug: true });
      assert.ok(argvOf().includes('--debug'));
      assert.ok(!hasOption(argvOf(), '--timeout'));
      assert.ok(!hasOption(argvOf(), '--connect-timeout'));
    });
  });

  describe('sysIds domain', () => {
    const rejected: Array<[string, string]> = [
      ['empty', ''],
      ['31 hex characters', 'a'.repeat(31)],
      ['33 hex characters', 'a'.repeat(33)],
      ['non-hex character', `${'a'.repeat(31)}g`],
      ['trailing comma', `${A},`],
      ['option-like value', `--ids=${A}`],
      ['newline separator', `${A}\n${B}`],
      [`more than ${MAX_MOVE_IDS} ids`, Array(MAX_MOVE_IDS + 1).fill(A).join(',')],
    ];
    for (const [label, sysIds] of rejected) {
      it(`rejects ${label} before spawning`, async () => {
        assertFailed(await command.execute({ sysIds, auth: 'dev' }), /Argument 'sysIds'/);
        assertNotCalled(mockProcessor.process);
      });
    }

    it(`accepts exactly ${MAX_MOVE_IDS} ids`, async () => {
      await command.execute({ sysIds: Array(MAX_MOVE_IDS).fill(A).join(','), auth: 'dev' });
      assertCalledTimes(mockProcessor.process, 1);
    });

    it('requires sysIds', async () => {
      assertFailed(await command.execute({ auth: 'dev' }), /Missing required argument 'sysIds'/);
      assertNotCalled(mockProcessor.process);
    });
  });

  describe('auth gate', () => {
    it('runs lazy auth discovery when no alias is passed', async () => {
      await command.execute({ sysIds: A });
      assertCalledTimes(ensureAuth, 1);
    });

    it('stops before spawn without an alias, never falling back to the CLI default profile', async () => {
      validation = { status: 'skipped' };
      assertFailed(await command.execute({ sysIds: A }), /requires authentication to a ServiceNow instance/);
      assertNotCalled(mockProcessor.process);
    });

    it('does not run discovery for an explicit alias', async () => {
      await command.execute({ sysIds: A, auth: 'dev' });
      assertNotCalled(ensureAuth);
    });

    it('stops before spawn when a configured instance resolved no alias', async () => {
      validation = { status: 'not_authenticated', message: 'No profile for https://x.service-now.com', actionRequired: 'Run now-sdk auth --add' };
      const result = await command.execute({ sysIds: A });
      assert.equal(result.success, false);
      assert.match(result.error?.message ?? '', /No profile for/);
      assertNotCalled(mockProcessor.process);
    });
  });

  describe('outcome', () => {
    const LOGIN = '[now-sdk] Customizing file(s)...\n[now-sdk] Attempting to log into instance http://localhost:8080 as admin.\n';
    const run = async (result: CommandResult, sysIds: string) => {
      mockProcessor = processorFixture(result);
      return new MoveCommand(mockProcessor, ensureAuth).execute({ sysIds, auth: 'dev' });
    };
    const ok = (output: string): CommandResult => ({ success: true, exitCode: 0, output });
    const failed = (output: string, message: string): CommandResult =>
      ({ success: false, exitCode: 1, output, error: new Error(message) });

    it('reports every requested record moved', async () => {
      const result = await run(ok(`${LOGIN}[now-sdk] Successfully moved 2 file(s) to app\n[now-sdk] downloading package for global incremental\n`), `${A},${C}`);
      assert.equal(result.success, true);
      assert.match(result.output, /^Moved 2 of 2 requested record\(s\) into the app\./);
    });

    it('marks a partial move and names the ids the CLI listed as not moved', async () => {
      const output = `${LOGIN}[now-sdk] Successfully moved 1 file(s) to app\n[now-sdk] WARN: Failed to move:\n ${b}\n\t${c}\n[now-sdk] downloading package for global incremental\n`;
      const result = await run(ok(output), `${A},${B},${C}`);
      assert.equal(result.success, true);
      assert.match(result.output, new RegExp(`^PARTIAL: moved 1 of 3 requested record\\(s\\) into the app\\. Not moved \\(not claimable\\): ${b}, ${c}\\.`));
      assert.ok(result.output.endsWith(output), 'keeps the CLI output after the summary');
    });

    it('fails when the CLI exits 0 having moved nothing', async () => {
      const result = await run(ok(`${LOGIN}[now-sdk] Moved 0 files. Please ensure files are valid records\n`), A);
      assertFailed(result, /No record was moved: the instance claimed none of the 1 requested sys_id\(s\)/);
    });

    it('fails closed when the CLI exits 0 without a move count', async () => {
      assertFailed(await run(ok(LOGIN), A), /did not report how many records it moved/);
    });

    it('explains a rejected claim request (nothing claimed)', async () => {
      const output = `${LOGIN}[now-sdk] ERROR: Error Customizing file(s): Bad Request\n`;
      const result = await run(failed(output, 'Error Customizing file(s): Bad Request'), A);
      assertFailed(result, /Bad Request\n\nThe instance rejected the whole claim request, so no record was claimed/);
    });

    it('warns that records were claimed when a later step failed', async () => {
      const output = `${LOGIN}[now-sdk] Successfully moved 1 file(s) to app\n[now-sdk] ERROR: transform failed\n`;
      const result = await run(failed(output, 'transform failed'), A);
      assertFailed(result, /The instance claimed 1 of 1 record\(s\) for the app before the failure.*Do not repeat the move/s);
    });

    it('passes other failures through unchanged', async () => {
      const result = await run(failed('[now-sdk] ERROR: Only Global apps can customize files by moving them into the app\n', 'Only Global apps can customize files by moving them into the app'), A);
      assertFailed(result, /^Only Global apps can customize files/);
    });
  });
});
