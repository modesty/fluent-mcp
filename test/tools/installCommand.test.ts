/**
 * Tests for InstallCommand with SDK v4.5.0 --skip-flow-activation flag
 */
import { beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '../support/mockAssertions.js';
import { configFixture, loggerFixture, processorFixture, SDK_BIN, sdkCliFixture, sessionFixture, tempProjectDir, type MockProcessor } from '../support/fixtures.js';

const WORKING_DIR = tempProjectDir('working-dir');

// Session replacement: the command resolves its working directory from the
// initialized session, which this suite pins to a fixed path.
const { session, mockOptions: sessionMockOptions } = sessionFixture({ workingDirectory: WORKING_DIR });

mock.module('../../src/utils/logger.js', loggerFixture().mockOptions);
mock.module('../../src/config.js', configFixture().mockOptions);
mock.module('../../src/utils/sdkCli.js', sdkCliFixture().mockOptions);
mock.module('../../src/utils/sessionManager.js', sessionMockOptions);

const { InstallCommand } = await import('../../src/tools/commands/installCommand.js');

describe('InstallCommand', () => {
  let mockProcessor: MockProcessor;

  beforeEach(() => {
    session.getAuthAlias.mock.mockImplementation(() => undefined);
    session.getAuthValidationResult.mock.mockImplementation(() => undefined);
    mockProcessor = processorFixture({ success: true, output: 'Mock install output', exitCode: 0 });
  });

  describe('Command execution', () => {
    it('should execute install without skipFlowActivation', async () => {
      const command = new InstallCommand(mockProcessor);
      const result = await command.execute({});

      assert.equal(result.success, true);
      assertCalledWith(
        mockProcessor.process,
        process.execPath,
        [SDK_BIN, 'install'],
        WORKING_DIR,
        900000,   // timeoutMs
        undefined  // signal
      );
    });

    it('should add --skip-flow-activation flag when true', async () => {
      const command = new InstallCommand(mockProcessor);
      const result = await command.execute({ skipFlowActivation: true });

      assert.equal(result.success, true);
      assertCalledWith(
        mockProcessor.process,
        process.execPath,
        [SDK_BIN, 'install', '--skip-flow-activation'],
        WORKING_DIR,
        900000,   // timeoutMs
        undefined  // signal
      );
    });

    it('should NOT add --skip-flow-activation flag when false', async () => {
      const command = new InstallCommand(mockProcessor);
      const result = await command.execute({ skipFlowActivation: false });

      assert.equal(result.success, true);
      const processArgs = mockProcessor.process.mock.calls[0].arguments[1];
      assert.ok(!processArgs.includes('--skip-flow-activation'));
    });

    it('should emit the yargs negation --no-async when async is false', async () => {
      const command = new InstallCommand(mockProcessor);
      await command.execute({ async: false });

      const processArgs = mockProcessor.process.mock.calls[0].arguments[1];
      assert.deepStrictEqual(processArgs, [SDK_BIN, 'install', '--no-async']);
    });

    it('should emit --async when async is true and nothing when it is omitted', async () => {
      const command = new InstallCommand(mockProcessor);
      await command.execute({ async: true });
      await command.execute({});

      assert.ok(mockProcessor.process.mock.calls[0].arguments[1].includes('--async'));
      assert.ok(!mockProcessor.process.mock.calls[1].arguments[1].includes('--async'));
      assert.ok(!mockProcessor.process.mock.calls[1].arguments[1].includes('--no-async'));
    });

    it('should include auth and skip-flow-activation together', async () => {
      const command = new InstallCommand(mockProcessor);
      const result = await command.execute({
        auth: 'my-alias',
        skipFlowActivation: true,
        debug: true
      });

      assert.equal(result.success, true);
      assertCalledWith(
        mockProcessor.process,
        process.execPath,
        [SDK_BIN, 'install', '--auth=my-alias', '--skip-flow-activation', '--debug'],
        WORKING_DIR,
        900000,   // timeoutMs
        undefined  // signal
      );
    });
  });
});
