import { CommandArgument, CommandResult } from '../../utils/types.js';
import { stripAnsi } from '../../utils/cliError.js';
import { AUTH_ARGUMENT, SessionAwareCLICommand, WORKING_DIRECTORY_ARGUMENT } from './sessionAwareCommand.js';
import { DEBUG_ARGUMENT } from './baseCommand.js';
import { cliOption } from './cliArgv.js';
import { SYS_ID_SOURCE } from './argValidation.js';
import { CONNECT_TIMEOUT_ARGUMENT, RESPONSE_TIMEOUT_ARGUMENT } from './responseTimeout.js';

/**
 * The most sys_ids one call accepts. Each becomes its own `--ids=<sys_id>`
 * entry (38 characters), and Windows caps a whole command line at 32,767.
 */
export const MAX_MOVE_IDS = 500;

/**
 * Splits a validated `sysIds` value into its sys_ids, lowercased, without
 * duplicates and in the order given. The CLI lists as "Failed to move" every
 * requested id that is not in the instance's (lowercase) claim result, so an
 * uppercase id that was claimed would be reported as not moved.
 */
export function parseSysIds(value: string): string[] {
  return [...new Set(value.split(',').map((id) => id.trim().toLowerCase()))];
}

const MOVED_LINE = /Successfully moved (\d+) file\(s\) to app/;
const MOVED_NONE_LINE = /Moved 0 files/;
const FAILED_MARKER = 'Failed to move:';
const CLAIM_REJECTED = /Error Customizing file\(s\): Bad Request/;

/**
 * What one `now-sdk move` run did, read from the CLI's own report. The CLI
 * exits 0 when the instance claims none of the ids (`Moved 0 files`, before any
 * transform or save) and when it claims only some of them (the rest listed
 * under `Failed to move:`), so the exit code alone cannot tell success from
 * nothing moved (sdk-api `Orchestrator.moveToApp`).
 * @param result The CLI run
 * @param requested The sys_ids passed to the CLI
 * @returns The result the tool reports
 */
export function moveOutcome(result: CommandResult, requested: readonly string[]): CommandResult {
  const output = stripAnsi(result.output);
  const failWith = (message: string): CommandResult =>
    ({ ...result, exitCode: result.exitCode || 1, success: false, error: new Error(message) });
  const moved = output.match(MOVED_LINE);
  const total = requested.length;

  if (!result.success) {
    if (moved) {
      return failWith(`${result.error?.message ?? 'now-sdk move failed'}\n\n` +
        `The instance claimed ${moved[1]} of ${total} record(s) for the app before the failure, so their ownership has ` +
        'already changed, but the project may not contain them. Do not repeat the move for them: run fluent_transform ' +
        '(no from, no table) to write the app\'s records and .claims.json into the project.');
    }
    if (CLAIM_REJECTED.test(output)) {
      return failWith(`${result.error?.message ?? 'now-sdk move failed'}\n\n` +
        'The instance rejected the whole claim request, so no record was claimed and the project is unchanged. Its ' +
        'customize-global endpoint answers Bad Request when no sys_id names a metadata record, when any of them ' +
        'belongs to a scope other than global, or when the app is not a global app. Remove those ids and retry.');
    }
    return result;
  }

  if (MOVED_NONE_LINE.test(output) && !moved) {
    return failWith(`No record was moved: the instance claimed none of the ${total} requested sys_id(s), so ` +
      'nothing was transformed and the project is unchanged. Only records owned by the global scope can be claimed; ' +
      'records of another scope, records another app already claimed, read-only platform files and records on tables ' +
      'not tracked by update sets cannot.');
  }
  if (!moved) {
    return failWith('now-sdk move exited 0 but did not report how many records it moved, so what the instance ' +
      'claimed is unknown. Check .claims.json in the generated directory and the records\' sys_claim rows on the ' +
      'instance before retrying.');
  }

  const marker = output.indexOf(FAILED_MARKER);
  const listed = marker === -1 ? '' : output.slice(marker + FAILED_MARKER.length).toLowerCase();
  const notMoved = requested.filter((id) => listed.includes(id));
  const summary = notMoved.length
    ? `PARTIAL: moved ${moved[1]} of ${total} requested record(s) into the app. Not moved (not claimable): ` +
      `${notMoved.join(', ')}. The moved records were written into the project; commit them with .claims.json.`
    : `Moved ${moved[1]} of ${total} requested record(s) into the app. Commit the generated files with .claims.json.`;
  return { ...result, output: `${summary}\n\n${result.output}` };
}

/**
 * `now-sdk move` (`sdk-cli/dist/command/move-to-app`, public since SDK v4.15.0;
 * the implementation is unchanged since v4.14.3): claims existing global-scope
 * instance records for a global-scoped app, then runs an incremental transform
 * that writes them into the project and updates `.claims.json`.
 *
 * The orchestrator (`sdk-api` `Orchestrator.moveToApp`) refuses a project whose
 * scope is not `global` and an app that is not installed on the instance,
 * before it sends the claim (`POST /api/sn_glider/metadata/customize-global/<scopeId>`).
 * The CLI declares `--ids` as a string array, which yargs builds from repeated
 * `--ids=<sys_id>` entries only: one comma-joined value stays a single element.
 */
export class MoveCommand extends SessionAwareCLICommand {
  name = 'fluent_move_records';
  description = 'Move existing global-scope records from a ServiceNow instance into this global-scoped Fluent app (SDK v4.15.0+, now-sdk move). CHANGES INSTANCE STATE: the instance claims each record for the app (a new sys_claim row), so its customization is owned, built, installed and versioned with the app from then on. Then an incremental transform writes the claimed records into the project as Fluent source and updates .claims.json, which must be committed. Requires a project whose now.config.json scope is global (the CLI refuses a scoped app before contacting the instance), the app already installed on the instance (run deploy_fluent_app first), and an Australia or later instance. Only records owned by the true global scope can be claimed; records of another scope, records another global app already claimed, read-only platform files, and records on tables not tracked by update sets cannot. A record that fails to claim is skipped and listed, and the rest are moved: the result starts with how many of the requested records moved (PARTIAL when some did not), and is an error when none moved. Requires instance authentication: pass auth, or set SN_INSTANCE_URL so the session alias is used; the CLI\'s default profile is never used.';
  // Changes record ownership on the instance and overwrites generated source in
  // the project, so clients must confirm before running.
  annotations = { openWorldHint: true, destructiveHint: true };
  // The claim is one request; the incremental transform that follows reads
  // the claimed records from the instance, like fluent_transform.
  timeoutMs = 600_000;
  arguments: CommandArgument[] = [
    WORKING_DIRECTORY_ARGUMENT,
    AUTH_ARGUMENT,
    {
      name: 'sysIds',
      type: 'string',
      required: true,
      domain: {
        kind: 'pattern',
        regex: new RegExp(`^${SYS_ID_SOURCE}(?:\\s*,\\s*${SYS_ID_SOURCE}){0,${MAX_MOVE_IDS - 1}}$`),
        expected: `a comma-separated list of 1 to ${MAX_MOVE_IDS} sys_ids (32 hexadecimal characters each)`,
      },
      description: `Comma-separated sys_ids of the instance records to move into the app (1 to ${MAX_MOVE_IDS}). Each must be a record owned by the global scope.`,
    },
    RESPONSE_TIMEOUT_ARGUMENT,
    CONNECT_TIMEOUT_ARGUMENT,
    DEBUG_ARGUMENT,
  ];

  protected async run(args: Record<string, unknown>, signal?: AbortSignal): Promise<CommandResult> {
    const ids = parseSysIds(args.sysIds as string);
    // requireAuth: a move changes record ownership, so it never falls back to the
    // CLI's default profile, which may name an unrelated instance.
    const result = await this.executeSdkCommand(args, {
      subcommand: 'move',
      flags: {
        auth: '--auth',
        timeoutSeconds: '--timeout',
        connectTimeoutSeconds: '--connect-timeout',
      },
      fixedFlags: ids.map((id) => cliOption('--ids', id)),
      requireAuth: true,
    }, signal);
    return moveOutcome(result, ids);
  }
}
