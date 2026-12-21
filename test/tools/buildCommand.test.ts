/**
 * Tests for BuildCommand with the SDK v4.14.0 `--sourceMap` flag. The CLI flag
 * has no default (the now.config.json `sourceMap` value applies), so only an
 * explicit value is forwarded, and `false` must be the yargs negation to
 * override a project that enables it.
 */
import { beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '../support/mockAssertions.js';
import { configFixture, loggerFixture, processorFixture, SDK_BIN, sdkCliFixture, sessionFixture, tempProjectDir, type MockProcessor } from '../support/fixtures.js';

const WORKING_DIR = tempProjectDir('working-dir');

mock.module('../../src/utils/logger.js', loggerFixture().mockOptions);
mock.module('../../src/config.js', configFixture().mockOptions);
mock.module('../../src/utils/sdkCli.js', sdkCliFixture().mockOptions);
mock.module('../../src/utils/sessionManager.js', sessionFixture({ workingDirectory: WORKING_DIR }).mockOptions);

const { BuildCommand } = await import('../../src/tools/commands/buildCommand.js');

describe('BuildCommand', () => {
  let mockProcessor: MockProcessor;

  beforeEach(() => {
    mockProcessor = processorFixture({ success: true, output: 'Build completed successfully', exitCode: 0 });
  });

  for (const [label, args, argv] of [
    ['omits the flag when sourceMap is not set (project setting applies)', {}, [SDK_BIN, 'build']],
    ['emits --sourceMap when true', { sourceMap: true }, [SDK_BIN, 'build', '--sourceMap']],
    ['emits the --no-sourceMap negation when false', { sourceMap: false }, [SDK_BIN, 'build', '--no-sourceMap']],
  ] as const) {
    it(label, async () => {
      const command = new BuildCommand(mockProcessor);
      const result = await command.execute({ ...args });

      assert.equal(result.success, true);
      assertCalledWith(mockProcessor.process, process.execPath, [...argv], WORKING_DIR, 180_000);
    });
  }
});
