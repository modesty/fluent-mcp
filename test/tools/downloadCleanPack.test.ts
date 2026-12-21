/**
 * download_fluent_app, clean_fluent_app and pack_fluent_app: the project
 * commands that map their arguments straight onto `now-sdk download|clean|pack`.
 */
import { beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '../support/mockAssertions.js';
import { configFixture, loggerFixture, processorFixture, SDK_BIN, sdkCliFixture, sessionFixture, tempProjectDir, type MockProcessor } from '../support/fixtures.js';

const WORKING_DIR = tempProjectDir('working-dir');

mock.module('../../src/utils/logger.js', loggerFixture().mockOptions);
mock.module('../../src/config.js', configFixture().mockOptions);
mock.module('../../src/utils/sdkCli.js', sdkCliFixture().mockOptions);
// Session replacement: commands resolve their working directory from the
// initialized session, which this suite pins to a fixed path.
mock.module('../../src/utils/sessionManager.js', sessionFixture({ workingDirectory: WORKING_DIR }).mockOptions);

const { DownloadCommand, CleanCommand, PackCommand } = await import('../../src/tools/commands/index.js');

describe('download, clean and pack', () => {
  let mockProcessor: MockProcessor;

  beforeEach(() => {
    mockProcessor = processorFixture({ success: true, output: 'Mock command output', exitCode: 0 });
  });

  describe('DownloadCommand', () => {
    it('should execute download command with required directory', async () => {
      const command = new DownloadCommand(mockProcessor);

      const result = await command.execute({ directory: 'my-app' });

      assert.equal(result.success, true);
      assert.ok(result.output.includes('Mock command output'));
      assertCalledWith(
        mockProcessor.process,
        process.execPath,
        [SDK_BIN, 'download', 'my-app'],
        WORKING_DIR,
        600000,   // timeoutMs
        undefined  // signal
      );
    });

    it('should execute download command with all arguments', async () => {
      const command = new DownloadCommand(mockProcessor);

      const result = await command.execute({
        directory: 'my-app',
        source: './src',
        incremental: true,
        debug: true
      });

      assert.equal(result.success, true);
      assertCalledWith(
        mockProcessor.process,
        process.execPath,
        [SDK_BIN, 'download', 'my-app', '--source=./src', '--incremental', '--debug'],
        WORKING_DIR,
        600000,   // timeoutMs
        undefined  // signal
      );
    });
  });

  describe('CleanCommand', () => {
    it('should execute clean command without arguments', async () => {
      const command = new CleanCommand(mockProcessor);

      const result = await command.execute({});

      assert.equal(result.success, true);
      assertCalledWith(
        mockProcessor.process,
        process.execPath,
        [SDK_BIN, 'clean'],
        WORKING_DIR,
        15000,    // timeoutMs
        undefined  // signal
      );
    });

    it('should execute clean command with source and debug', async () => {
      const command = new CleanCommand(mockProcessor);

      const result = await command.execute({
        source: 'src',
        debug: true
      });

      assert.equal(result.success, true);
      assertCalledWith(
        mockProcessor.process,
        process.execPath,
        [SDK_BIN, 'clean', '--source=src', '--debug'],
        WORKING_DIR,
        15000,    // timeoutMs
        undefined  // signal
      );
    });
  });

  describe('PackCommand', () => {
    it('should execute pack command without arguments', async () => {
      const command = new PackCommand(mockProcessor);

      const result = await command.execute({});

      assert.equal(result.success, true);
      assertCalledWith(
        mockProcessor.process,
        process.execPath,
        [SDK_BIN, 'pack'],
        WORKING_DIR,
        30000,    // timeoutMs
        undefined  // signal
      );
    });

    it('should execute pack command with source and debug', async () => {
      const command = new PackCommand(mockProcessor);

      const result = await command.execute({
        source: './build',
        debug: true
      });

      assert.equal(result.success, true);
      assertCalledWith(
        mockProcessor.process,
        process.execPath,
        [SDK_BIN, 'pack', '--source=./build', '--debug'],
        WORKING_DIR,
        30000,    // timeoutMs
        undefined  // signal
      );
    });
  });
});
