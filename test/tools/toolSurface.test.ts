/**
 * The tool surface in one table: every tool's advertised arguments, annotations
 * and the description guarantees that must survive a rewrite. An SDK bump that
 * adds, renames or reorders an argument changes exactly one row here.
 *
 * The table is compared with what `tools/list` serves (test/support/listTools.ts),
 * so it pins what clients receive. toolSchema.test.ts proves, for every tool,
 * that the advertised schema is the compiled form of its declaration, and
 * manifest.test.ts that manifest.json lists exactly these tools.
 *
 * Native runner: the logger mock is registered before the server modules are
 * imported, so they are loaded with dynamic import() below the registration.
 */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import type { Tool } from '@modelcontextprotocol/server';
import { loggerFixture } from '../support/fixtures.js';
import { listTools } from '../support/listTools.js';

mock.module('../../src/utils/logger.js', loggerFixture().mockOptions);

const { ToolsManager } = await import('../../src/tools/toolsManager.js');
const { ResourceCatalog } = await import('../../src/res/resourceCatalog.js');

interface ToolSurface {
  /**
   * The advertised arguments in order: `name!` required, `name?` optional,
   * then `:type` unless it is plain text (`enum` and `pattern` are text with
   * that domain). `workingDirectory` appears on the Fluent project commands
   * only.
   */
  args: string;
  annotations: NonNullable<Tool['annotations']>;
  /** What the tool description must keep saying. */
  mentions?: RegExp[];
  /** What each named argument's description must keep saying. */
  argMentions?: Record<string, RegExp[]>;
}

const PACKAGE_SOURCE = /^Path to the directory that contains package\.json configuration$/;

const SURFACE: Record<string, ToolSurface> = {
  build_fluent_app: {
    args: 'workingDirectory? sourceMap?:boolean debug?:boolean',
    annotations: { idempotentHint: true },
  },
  check_auth_status: {
    args: '',
    annotations: { readOnlyHint: true, idempotentHint: true },
  },
  cicd_fluent_app: {
    args: `workingDirectory? action!:enum scope? appSysId?:pattern appVersion? baseAppVersion?
      autoUpgradeBaseApp?:boolean devNotes? wait?:boolean pollTimeout?:integer auth? output?:enum
      select?:pattern debug?:boolean`,
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true },
  },
  // No workingDirectory: these leaves read nothing from the project, so a broken
  // FLUENT_MCP_WORKING_DIR cannot block a result lookup. Destructive because `run`
  // executes real ATF steps: annotations are per tool, so the widest reach wins.
  cicd_fluent_test: {
    args: `target!:enum action!:enum testSuiteSysId?:pattern testSuiteName? testSysId?:pattern testName?
      progressId?:pattern resultId?:pattern pattern? limit?:integer browserName?:enum browserVersion?
      osName? osVersion? runInCloud?:boolean isPerformanceRun?:boolean captureNodeLogs?:boolean
      wait?:boolean pollTimeout?:integer auth? output?:enum select?:pattern debug?:boolean`,
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true },
  },
  clean_fluent_app: {
    args: 'workingDirectory? source? debug?:boolean',
    annotations: { destructiveHint: true, idempotentHint: true },
    mentions: [/Delete the build output directory/],
    argMentions: { source: [PACKAGE_SOURCE] },
  },
  deploy_fluent_app: {
    args: 'workingDirectory? auth? skipFlowActivation?:boolean async?:boolean debug?:boolean',
    annotations: { openWorldHint: true, destructiveHint: true, idempotentHint: false },
    argMentions: {
      skipFlowActivation: [/flow activation/],
      async: [/CLI default true since SDK v4\.12\.0/, /Set false to force a synchronous install/],
    },
  },
  download_fluent_app: {
    args: `workingDirectory? auth? directory! source? incremental?:boolean timeoutSeconds?:integer
      connectTimeoutSeconds?:integer debug?:boolean`,
    annotations: { openWorldHint: true, destructiveHint: true },
    mentions: [/Download application metadata from a ServiceNow instance/],
  },
  // A writer: it returns command text and runs nothing, so it is read-only and
  // not open-world.
  download_fluent_dependencies: {
    args: 'workingDirectory? auth? debug?:boolean',
    annotations: { readOnlyHint: true, idempotentHint: true },
    mentions: [/Does NOT execute the command directly/i, /returns a shell command/i],
  },
  // `now-sdk explain` declares no --source option, so none is advertised.
  explain_fluent_api: {
    args: 'topic? list?:boolean peek?:boolean format?:enum range?:pattern debug?:boolean',
    annotations: { readOnlyHint: true, idempotentHint: true },
    mentions: [/Look up Fluent SDK documentation/, /no authentication or active Fluent project required/],
  },
  // script XOR file is a validateArgs rule, so neither is schema-required.
  // workingDirectory only locates `file` inside the project. Guardrails: no
  // recordForRollback opt-out and no output switch.
  fluent_exec_script: {
    args: `script? file? workingDirectory? scope!:pattern reason! timeoutMs?:integer serverLogs?:boolean
      select?:pattern auth? debug?:boolean`,
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true },
    mentions: [
      /show the user the full script/,
      /explicit approval for that run/,
      /never retry automatically/,
      /rollback only reverts record changes/,
      /query_fluent_records/,
      /show the file's full CONTENT, not just its path/,
      /lost, empty or unexpected response can follow execution/,
      /check Script Execution History \(sys_script_execution_history\) on the instance first/,
    ],
    argMentions: {
      select: [
        /result leaves execution uncertain/,
        /check Script Execution History before retrying/,
        // A selection does not always show whether the script ran.
        /^(?![\s\S]*always shows whether the script ran)/,
      ],
    },
  },
  fluent_move_records: {
    args: 'workingDirectory? auth? sysIds!:pattern timeoutSeconds?:integer connectTimeoutSeconds?:integer debug?:boolean',
    annotations: { openWorldHint: true, destructiveHint: true },
    mentions: [/CHANGES INSTANCE STATE/, /scope is global/, /\.claims\.json/, /PARTIAL/, /an error when none moved/, /default profile is never used/],
  },
  // The developing-apps guide says --table scopes an instance pull; the
  // orchestrator's resolveTableTransformFiles only ever reads local XML.
  fluent_transform: {
    args: `workingDirectory? from? directory? auth? table? id? force?:boolean format?:boolean
      timeoutSeconds?:integer connectTimeoutSeconds?:integer debug?:boolean`,
    annotations: { openWorldHint: true, destructiveHint: true },
    mentions: [/table without id only filters local XML/, /it does not download/, /cannot be combined with auth or id/],
    argMentions: {
      table: [/no download/],
      from: [/cannot be combined with auth or id/],
    },
  },
  get_fluent_knowledge: {
    args: 'kind!:enum metadataType?:enum snippetId?',
    annotations: { readOnlyHint: true, idempotentHint: true },
  },
  // The intent-specific arguments are required per intent by validateArgs, not
  // by the schema.
  init_fluent_app: {
    args: `intent?:enum from? appName? packageName? scopeName? template?:enum auth? timeoutSeconds?:integer
      connectTimeoutSeconds?:integer workingDirectory! debug?:boolean`,
    annotations: { openWorldHint: true, idempotentHint: false },
    mentions: [/Initialize a new Fluent/, /convert/],
    argMentions: {
      intent: [/conversion/, /creation/],
      template: [/For creation only/],
      appName: [/For creation/],
      scopeName: [/x_/],
      from: [/For conversion/],
    },
  },
  pack_fluent_app: {
    args: 'workingDirectory? source? debug?:boolean',
    annotations: { idempotentHint: true },
    mentions: [/Package a built Fluent/],
    argMentions: { source: [PACKAGE_SOURCE] },
  },
  query_fluent_records: {
    args: `table!:pattern query! fields? limit?:integer offset?:integer displayValue?:enum view? queryCategory?
      excludeReferenceLink?:boolean noCount?:boolean queryNoDomain?:boolean timeout?:integer select?:pattern
      auth? debug?:boolean`,
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  sdk_info: {
    args: 'flag!:enum command?:pattern',
    annotations: { readOnlyHint: true, idempotentHint: true },
  },
};

interface AdvertisedProperty {
  type?: string;
  enum?: unknown;
  pattern?: unknown;
  description?: string;
}

const propertiesOf = (tool: Tool) =>
  ((tool.inputSchema as { properties?: Record<string, AdvertisedProperty> }).properties ?? {});

/** The table's view of one advertised tool. */
function surfaceOf(tool: Tool) {
  const required = new Set((tool.inputSchema as { required?: string[] }).required ?? []);
  return {
    args: Object.entries(propertiesOf(tool)).map(([name, property]) => {
      const kind = property.enum ? 'enum' : property.pattern ? 'pattern' : property.type;
      return `${name}${required.has(name) ? '!' : '?'}${kind === 'string' ? '' : `:${kind}`}`;
    }),
    annotations: tool.annotations,
  };
}

const advertised = await listTools(new ToolsManager(new ResourceCatalog()));

describe('tool surface', () => {
  it('advertises exactly the tools, arguments and annotations in the table', () => {
    assert.deepStrictEqual(
      Object.fromEntries(advertised.map((tool) => [tool.name, surfaceOf(tool)])),
      Object.fromEntries(Object.entries(SURFACE).map(([name, { args, annotations }]) => [
        name,
        { args: args.split(/\s+/).filter(Boolean), annotations },
      ]))
    );
  });

  it('keeps every description guarantee in the table', () => {
    const byName = new Map(advertised.map((tool) => [tool.name, tool]));
    for (const [name, { mentions = [], argMentions = {} }] of Object.entries(SURFACE)) {
      const tool = byName.get(name);
      assert.ok(tool, `${name} is not advertised`);
      for (const pattern of mentions) {
        assert.match(tool.description ?? '', pattern, `${name} description`);
      }
      for (const [arg, patterns] of Object.entries(argMentions)) {
        for (const pattern of patterns) {
          assert.match(propertiesOf(tool)[arg]?.description ?? '', pattern, `${name}.${arg} description`);
        }
      }
    }
  });
});
