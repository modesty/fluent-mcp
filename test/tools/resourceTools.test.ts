/**
 * Unit tests for get_fluent_knowledge, the one tool over the resource catalog,
 * and for check_auth_status. Both declare an `outputSchema`, and every
 * successful result's `structuredContent` is checked against it the way the
 * MCP SDK's `validateToolOutput` does.
 *
 * Native runner: the filesystem is stubbed on the shared node:fs object, so the
 * real ResourceCatalog reads canned directory listings and file contents. The
 * stubs are installed with the running test's mock tracker and restored when
 * the test ends. Configuration uses configFixture() with its default resource
 * paths (/test/res/spec, /test/res/snippet, /test/res/instruct) - because the stubs key on those path
 * segments, which a staged checkout path could otherwise collide with. One
 * suite reads the real res/ tree instead, through a catalog on its directories.
 */
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { configFixture, loggerFixture } from '../support/fixtures.js';
import type { CommandResult } from '../../src/utils/types.js';

mock.module('../../src/config.js', configFixture().mockOptions);
mock.module('../../src/utils/logger.js', loggerFixture().mockOptions);

const { GetFluentKnowledgeCommand, CheckAuthStatusCommand } = await import('../../src/tools/resources/resourceTools.js');
const { ResourceCatalog } = await import('../../src/res/resourceCatalog.js');
const { SessionManager } = await import('../../src/utils/sessionManager.js');
const { ResourceType } = await import('../../src/utils/types.js');

/** A successful result whose structuredContent passes the tool's outputSchema, as the MCP SDK checks it. */
function assertValidOutput(command: { outputSchema: z.ZodRawShape }, result: CommandResult): void {
  assert.equal(result.success, true);
  assert.notEqual(result.structuredContent, undefined);
  const parsed = z.object(command.outputSchema).safeParse(result.structuredContent);
  assert.ok(parsed.success, JSON.stringify(parsed.error?.issues));
}

describe('Resource Tool Commands', () => {
  // Test metadata type to use throughout tests
  const TEST_METADATA_TYPE = 'business-rule';
  const TEST_SNIPPET_ID = '0001';

  const mockTypes = ['business-rule', 'script-include', 'client-script', 'ui-action'];
  const mockSpecContent = 'Business Rule spec\nBusinessRule(';
  const mockSnippetContent = 'Business Rule API example\nBusinessRule(';
  const mockInstructContent = 'Instructions for Fluent Business Rule API';

  /** The canned directory listings. */
  const listDirectory = async (path: string): Promise<string[]> => {
    if (path.includes('instruct')) {
      return [
        'fluent_instruct_business-rule.md',
        'fluent_instruct_script-include.md',
        'fluent_instruct_client-script.md',
        'fluent_instruct_ui-action.md',
      ];
    } else if (path.includes('snippet')) {
      return [
        'fluent_snippet_business-rule_0001.md',
        'fluent_snippet_business-rule_0002.md',
        'fluent_snippet_business-rule_0003.md',
      ];
    } else if (path.includes('spec')) {
      return mockTypes.map((type) => `fluent_spec_${type}.md`);
    }
    return [];
  };

  // Set up file operation stubs before each test. A beforeEach hook runs with the
  // current test's context, so the stubs are restored when the test ends.
  beforeEach((hook) => {
    const t = hook as TestContext;

    t.mock.method(fs.promises, 'readdir', listDirectory);

    t.mock.method(fs.promises, 'readFile', async (path: string) => {
      if (path.includes('spec')) {
        return mockSpecContent;
      } else if (path.includes('snippet')) {
        return mockSnippetContent;
      } else if (path.includes('instruct')) {
        return mockInstructContent;
      }
      return '';
    });
  });

  let command: InstanceType<typeof GetFluentKnowledgeCommand>;

  beforeEach(() => {
    command = new GetFluentKnowledgeCommand();
  });

  describe("kind 'spec'", () => {
    it('returns the API specification for a metadata type', async () => {
      const result = await command.execute({ kind: 'spec', metadataType: TEST_METADATA_TYPE });

      assert.equal(result.exitCode, 0);
      assertValidOutput(command, result);
      assert.equal(result.output, mockSpecContent);
      assert.deepEqual(result.structuredContent, {
        content: mockSpecContent, resourceType: 'spec', metadataType: TEST_METADATA_TYPE,
      });
    });

    it('reports a supported type the catalog has no file for as not found', async () => {
      // acl is a ServiceNowMetadataType member, but not in the mocked listing.
      const result = await command.execute({ kind: 'spec', metadataType: 'acl' });

      assert.equal(result.success, false);
      assert.match(result.output, /No spec resource found for metadata type 'acl'\. Call get_fluent_knowledge with only kind 'spec'/);
      assert.notEqual(result.error, undefined);
    });

    it('lists the types that have a spec when metadataType is omitted (or null)', async () => {
      for (const args of [{ kind: 'spec' }, { kind: 'spec', metadataType: null }]) {
        const result = await command.execute(args);

        assertValidOutput(command, result);
        assert.equal(result.output,
          `Available Fluent metadata types with an API specification (4):\n${[...mockTypes].sort().join('\n')}\n\n` +
          "Call get_fluent_knowledge with kind 'spec' and a metadataType to read one.");
        assert.deepEqual(result.structuredContent?.availableTypes, [...mockTypes].sort());
      }
    });
  });

  describe("kind 'instruct'", () => {
    it('lists only the types that have a guide, each of which can be read (sparse catalog)', async () => {
      // Re-point the stub rather than stacking a second mock on readdir: the
      // tracker restores mocks in creation order, so a stacked one would leave
      // the first stub installed for the suites that follow.
      (fs.promises.readdir as unknown as ReturnType<typeof mock.fn<typeof listDirectory>>).mock.mockImplementation(
        async (path: string) => path.includes('instruct') ? ['fluent_instruct_business-rule.md'] : listDirectory(path));
      const sparse = new GetFluentKnowledgeCommand();

      const listing = await sparse.execute({ kind: 'instruct' });
      assertValidOutput(sparse, listing);
      assert.deepEqual(listing.structuredContent?.availableTypes, [TEST_METADATA_TYPE]);
      assert.match(listing.output, /^Available Fluent metadata types with an authoring guide \(1\):\nbusiness-rule\n/);

      const listed = await sparse.execute({ kind: 'instruct', metadataType: TEST_METADATA_TYPE });
      assertValidOutput(sparse, listed);
      assert.equal(listed.structuredContent?.resourceType, 'instruct');
      const unlisted = await sparse.execute({ kind: 'instruct', metadataType: 'script-include' });
      assert.match(unlisted.output, /No instruct resource found for metadata type 'script-include'/);
    });
  });

  describe("kind 'snippet'", () => {
    it('returns a specific snippet when snippetId is provided', async () => {
      const result = await command.execute({ kind: 'snippet', metadataType: TEST_METADATA_TYPE, snippetId: TEST_SNIPPET_ID });

      assertValidOutput(command, result);
      assert.equal(result.output, mockSnippetContent);
      assert.equal(result.structuredContent?.snippetId, TEST_SNIPPET_ID);
      assert.equal(result.structuredContent?.additionalSnippetIds, undefined);
    });

    it('returns the first snippet and names the others when snippetId is omitted, empty or null', async () => {
      for (const snippetId of [undefined, '', null]) {
        const result = await command.execute({ kind: 'snippet', metadataType: TEST_METADATA_TYPE, snippetId });

        assertValidOutput(command, result);
        assert.equal(result.output, `${mockSnippetContent}\n\nAdditional snippets available: 0002, 0003`);
        assert.equal(result.structuredContent?.snippetId, '0001');
        assert.deepEqual(result.structuredContent?.additionalSnippetIds, ['0002', '0003']);
      }
    });

    it('reports an unknown snippet id with the ids that exist, never another snippet', async () => {
      const result = await command.execute({ kind: 'snippet', metadataType: TEST_METADATA_TYPE, snippetId: '9999' });

      assert.equal(result.success, false);
      assert.match(result.output, /Snippet '9999' not found for metadata type 'business-rule'/);
      assert.match(result.output, /Available snippet ids: 0001, 0002, 0003\./);
      assert.ok(!result.output.includes(mockSnippetContent));
    });

    it('reports a supported type without snippets', async () => {
      const result = await command.execute({ kind: 'snippet', metadataType: 'script-include' });

      assert.equal(result.success, false);
      assert.match(result.output, /No snippets found for metadata type 'script-include'/);
    });
  });

  describe('the input contract', () => {
    const rejected = async (args: Record<string, unknown>, message: RegExp) => {
      const result = await command.execute(args);
      assert.equal(result.success, false, JSON.stringify(args));
      assert.match(result.output, message);
      assert.ok(!result.output.includes('Business Rule'), 'no content is served');
    };

    it('requires kind, from a closed set', async () => {
      await rejected({ metadataType: TEST_METADATA_TYPE }, /kind: Missing required argument 'kind'/);
      await rejected({ kind: 'guide', metadataType: TEST_METADATA_TYPE }, /Argument 'kind' must be one of: spec, instruct, snippet\. Received: "guide"/);
    });

    it('accepts only a supported, lowercase metadata type', async () => {
      for (const metadataType of ['BUSINESS-RULE', 'non-existent', 'x/../../../README', '']) {
        await rejected({ kind: 'spec', metadataType }, /metadataType: Argument 'metadataType' must be one of: /);
      }
    });

    it('takes snippetId only for kind snippet, and only with a metadata type', async () => {
      for (const kind of ['spec', 'instruct']) {
        await rejected({ kind, metadataType: TEST_METADATA_TYPE, snippetId: TEST_SNIPPET_ID }, new RegExp(`snippetId applies only to kind 'snippet', not '${kind}'`));
      }
      await rejected({ kind: 'snippet', snippetId: TEST_SNIPPET_ID }, /snippetId needs a metadataType/);
    });
  });
});

describe('get_fluent_knowledge over the real res/ tree', () => {
  // Tests run from the repository root, which holds the res/ tree that ships.
  const command = new GetFluentKnowledgeCommand(new ResourceCatalog({
    [ResourceType.SPEC]: path.resolve('res/spec'),
    [ResourceType.SNIPPET]: path.resolve('res/snippet'),
    [ResourceType.INSTRUCT]: path.resolve('res/instruct'),
  }));

  it('lists, per kind, only the types that have that kind', async () => {
    const types = async (kind: string) => {
      const result = await command.execute({ kind });
      assertValidOutput(command, result);
      return result.structuredContent?.availableTypes as string[];
    };
    const specTypes = await types('spec');
    assert.deepEqual(await types('instruct'), specTypes);
    // atf-form-sp has a spec but no snippet.
    const snippetTypes = await types('snippet');
    assert.ok(specTypes.includes('atf-form-sp') && !snippetTypes.includes('atf-form-sp'));
    assert.deepEqual(snippetTypes, specTypes.filter((type) => type !== 'atf-form-sp'));
  });
});

describe('check_auth_status', () => {
  // SessionManager is a process-wide singleton; start and end from an empty session.
  beforeEach(() => SessionManager.getInstance().clearSession());
  afterEach(() => SessionManager.getInstance().clearSession());

  it('reports an unknown status, valid against its outputSchema, when validation cached no result', async () => {
    const command = new CheckAuthStatusCommand();

    const result = await command.execute();

    assertValidOutput(command, result);
    assert.equal(result.structuredContent?.status, 'unknown');
  });

  it('returns the cached authenticated result that lazy validation stored, valid against its outputSchema', async () => {
    const cached = {
      status: 'authenticated' as const,
      alias: 'dev-profile',
      host: 'dev12345.service-now.com',
      authType: 'oauth',
      isDefault: true,
      message: 'Authenticated with profile dev-profile',
      timestamp: '2026-01-01T00:00:00.000Z',
    };
    // The command awaits validation before it reads the session, so a result
    // stored by validation itself is the one returned.
    const ensureAuthValidated = mock.fn(async () => {
      SessionManager.getInstance().setAuthValidationResult(cached);
    });
    const command = new CheckAuthStatusCommand(ensureAuthValidated);

    const result = await command.execute();

    assert.equal(ensureAuthValidated.mock.callCount(), 1);
    assertValidOutput(command, result);
    assert.deepEqual(result.structuredContent, cached);
    assert.deepEqual(JSON.parse(result.output), cached);
  });
});
