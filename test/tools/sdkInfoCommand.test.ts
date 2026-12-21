/**
 * sdk_info: the bundled `now-sdk --version`, and `now-sdk [<command>] --help`,
 * run from the neutral package directory through a real CLIExecutor whose
 * process runner is a mock.
 */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertNotCalled } from '../support/mockAssertions.js';
import { configFixture, loggerFixture, SDK_BIN, sdkCliFixture } from '../support/fixtures.js';
import { assertFailed } from '../support/results.js';
import type { ProcessResult, ProcessRunner } from '../../src/utils/types.js';

// The command reads the neutral project root (configFixture: '/test') and
// resolves the bundled CLI through config/sdkCli, both replaced here.
mock.module('../../src/config.js', configFixture().mockOptions);
mock.module('../../src/utils/logger.js', loggerFixture().mockOptions);
mock.module('../../src/utils/sdkCli.js', sdkCliFixture().mockOptions);

const { SdkInfoCommand } = await import('../../src/tools/commands/sdkInfoCommand.js');
const { CLIExecutor } = await import('../../src/tools/processors/cliExecutor.js');

/** sdk_info over a runner that answers every call with `result`. */
function sdkInfo(result: ProcessResult = { stdout: 'ServiceNow SDK Help information', stderr: '', exitCode: 0 }) {
  const run = mock.fn<ProcessRunner['run']>(async () => result);
  return { command: new SdkInfoCommand(new CLIExecutor({ run })), run };
}

describe('SdkInfoCommand', () => {
  it('reports the version from now-sdk -v', async () => {
    // `now-sdk --version` prints the bare version (verified on SDK 4.14.0).
    const { command, run } = sdkInfo({ stdout: '4.14.0', stderr: '', exitCode: 0 });

    const result = await command.execute({ flag: '-v' });

    assert.equal(result.success, true);
    assert.equal(result.output, 'ServiceNow SDK Version Information:\n\n4.14.0');
    assertCalledWith(run, process.execPath, [SDK_BIN, '-v'], '/test', 10_000);
  });

  it('returns the general help from now-sdk --help', async () => {
    const { command, run } = sdkInfo();

    const result = await command.execute({ flag: '-h' });

    assert.equal(result.success, true);
    assert.ok(result.output.includes('ServiceNow SDK Help information'));
    assertCalledWith(run, process.execPath, [SDK_BIN, '--help'], '/test', 10_000);
  });

  it('returns the help for one command from now-sdk <command> --help', async () => {
    const { command, run } = sdkInfo({ stdout: 'Help for auth command', stderr: '', exitCode: 0 });

    const result = await command.execute({ flag: '-h', command: 'auth' });

    assert.equal(result.success, true);
    assert.equal(result.exitCode, 0);
    assert.equal(result.error, undefined);
    assert.ok(result.output.includes('Help for auth command'));
    assertCalledWith(run, process.execPath, [SDK_BIN, 'auth', '--help'], '/test', 10_000);
  });

  it('rejects a flag it does not run (-lm)', async () => {
    const { command, run } = sdkInfo();

    assertFailed(
      await command.execute({ flag: '-lm' }),
      /Argument 'flag' must be one of: -v, --version, -h, --help\. Received: "-lm"/
    );
    assertNotCalled(run);
  });

  it('rejects a help command that begins with "-"', async () => {
    const { command, run } = sdkInfo();

    assertFailed(
      await command.execute({ flag: '--help', command: '--debug' }),
      /Argument 'command' must be a command name: letters, digits, "_" and "-", not beginning with "-"\. Received: "--debug"/
    );
    assertNotCalled(run);
  });

  it('rejects a command name without the help flag', async () => {
    const { command, run } = sdkInfo();

    assertFailed(await command.execute({ flag: '-v', command: 'build' }), "The 'command' argument is only valid with -h/--help flag");
    assertNotCalled(run);
  });

  it('reports a failed CLI run', async () => {
    const { command } = sdkInfo({ stdout: '', stderr: 'Command not found', exitCode: 1 });

    const result = await command.execute({ flag: '-v' });

    assert.equal(result.success, false);
    assert.equal(result.exitCode, 1);
    assert.notEqual(result.error, undefined);
  });
});
