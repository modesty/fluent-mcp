/**
 * explain_fluent_api: `now-sdk explain [topic]` with --list, --peek, --format
 * and --range, run from the neutral package directory (no Fluent project).
 */
import { beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertNotCalled } from '../support/mockAssertions.js';
import { configFixture, loggerFixture, processorFixture, SDK_BIN, sdkCliFixture, type MockProcessor } from '../support/fixtures.js';
import { assertFailed } from '../support/results.js';

// The neutral cwd for a command that needs no Fluent project is the project root.
const config = configFixture();
config.getProjectRootPath.mock.mockImplementation(() => '/mock/project/root');

mock.module('../../src/utils/logger.js', loggerFixture().mockOptions);
mock.module('../../src/config.js', config.mockOptions);
mock.module('../../src/utils/sdkCli.js', sdkCliFixture().mockOptions);

const { ExplainCommand } = await import('../../src/tools/commands/explainCommand.js');

describe('ExplainCommand', () => {
  let mockProcessor: MockProcessor;

  beforeEach(() => {
    mockProcessor = processorFixture({ success: true, output: 'Mock command output', exitCode: 0 });
  });

  it('should execute basic topic lookup', async () => {
    const command = new ExplainCommand(mockProcessor);

    const result = await command.execute({ topic: 'BusinessRule' });

    assert.equal(result.success, true);
    assertCalledWith(
      mockProcessor.process,
      process.execPath,
      [SDK_BIN, 'explain', 'BusinessRule'],
      '/mock/project/root',
      15000,
      undefined
    );
  });

  it('should reject a topic that begins with "-" (it would switch on --list)', async () => {
    const command = new ExplainCommand(mockProcessor);

    assertFailed(await command.execute({ topic: '--list' }), /Argument 'topic' must not begin with "-"/);
    assertNotCalled(mockProcessor.process);
  });

  it('should pass --list when list=true (no topic required)', async () => {
    const command = new ExplainCommand(mockProcessor);

    const result = await command.execute({ list: true });

    assert.equal(result.success, true);
    assertCalledWith(
      mockProcessor.process,
      process.execPath,
      [SDK_BIN, 'explain', '--list'],
      '/mock/project/root',
      15000,
      undefined
    );
  });

  it('should combine --list with a topic filter', async () => {
    const command = new ExplainCommand(mockProcessor);

    const result = await command.execute({ list: true, topic: 'flow' });

    assert.equal(result.success, true);
    assertCalledWith(
      mockProcessor.process,
      process.execPath,
      [SDK_BIN, 'explain', 'flow', '--list'],
      '/mock/project/root',
      15000,
      undefined
    );
  });

  it('should pass --peek and --format=raw', async () => {
    const command = new ExplainCommand(mockProcessor);

    const result = await command.execute({
      topic: 'BusinessRule',
      peek: true,
      format: 'raw',
    });

    assert.equal(result.success, true);
    assertCalledWith(
      mockProcessor.process,
      process.execPath,
      [SDK_BIN, 'explain', 'BusinessRule', '--format=raw', '--peek'],
      '/mock/project/root',
      15000,
      undefined
    );
  });

  it('should return error when neither topic nor list is provided', async () => {
    const command = new ExplainCommand(mockProcessor);

    const result = await command.execute({});

    assert.equal(result.success, false);
    assert.ok(result.output.includes('Provide a topic'));
    assertNotCalled(mockProcessor.process);
  });

  // SDK v4.14.2: --range pages through the ranked fuzzy matches of a topic.
  for (const range of ['7', '3-7']) {
    it(`should pass --range=${range} with a topic`, async () => {
      const command = new ExplainCommand(mockProcessor);

      const result = await command.execute({ topic: 'reusable test', range });

      assert.equal(result.success, true);
      assertCalledWith(
        mockProcessor.process,
        process.execPath,
        [SDK_BIN, 'explain', 'reusable test', `--range=${range}`],
        '/mock/project/root',
        15000,
        undefined
      );
    });
  }

  // The CLI's .check() rejects these after spawn; the tool mirrors it up front.
  for (const range of ['0', '7-3', '0-4']) {
    it(`should reject the range ${JSON.stringify(range)} before spawning`, async () => {
      const command = new ExplainCommand(mockProcessor);

      assertFailed(await command.execute({ topic: 'flow', range }), /Argument 'range' must be "<n>" or "<from>-<to>"/);
      assertNotCalled(mockProcessor.process);
    });
  }

  for (const range of ['-3', '3-', 'a-b', '3 - 7']) {
    it(`should reject the malformed range ${JSON.stringify(range)} by schema`, async () => {
      const command = new ExplainCommand(mockProcessor);

      assertFailed(await command.execute({ topic: 'flow', range }), /range/);
      assertNotCalled(mockProcessor.process);
    });
  }

  it('should refuse range without a topic (the CLI would ignore it)', async () => {
    const command = new ExplainCommand(mockProcessor);

    const result = await command.execute({ list: true, range: '5' });

    assert.equal(result.success, false);
    assert.match(result.output, /'range' requires a topic/);
    assertNotCalled(mockProcessor.process);
  });

  it('should refuse range combined with list=true (SDK v4.14.2 list mode drops items across pages)', async () => {
    const command = new ExplainCommand(mockProcessor);

    const result = await command.execute({ list: true, topic: 'flow', range: '1-3' });

    assert.equal(result.success, false);
    assert.match(result.output, /'range' cannot be used with list=true/);
    assert.match(result.output, /Omit range to get a filtered topic list/);
    assert.match(result.output, /numbered "closest topics by relevance" results/);
    assertNotCalled(mockProcessor.process);
  });

  it('should reject invalid format value', async () => {
    const command = new ExplainCommand(mockProcessor);

    assertFailed(
      await command.execute({ topic: 'BusinessRule', format: 'json' }),
      /Argument 'format' must be one of: pretty, raw\. Received: "json"/
    );
    assertNotCalled(mockProcessor.process);
  });
});
