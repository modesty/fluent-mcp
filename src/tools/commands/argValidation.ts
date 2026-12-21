import type { ArgumentDomain, CommandArgument } from '../../utils/types.js';

/**
 * Argument domains shared by several commands, and the machine-output
 * arguments (`output`, `select`) built on them. Required arguments, types,
 * closed choices, grammars, integer bounds, and the control-character rule are
 * declared on each `CommandArgument` and compiled into its input schema
 * (`src/tools/toolSchema.ts`).
 */

/**
 * The path grammar the SDK's `--select` extractor accepts (`@servicenow/sdk-cli`
 * `util/json-select.ts`): dot-separated property names, each optionally
 * subscripted with a non-negative integer — e.g. `records[0].sys_id`.
 */
const SELECT_PATH_DOMAIN: ArgumentDomain = {
  kind: 'pattern',
  regex: /^[A-Za-z0-9_$-]+(?:\[\d+\])*(?:\.[A-Za-z0-9_$-]+(?:\[\d+\])*)*$/,
  expected: 'a dot/bracket path such as "records[0].sys_id" — property names separated by ".", ' +
    'each optionally subscripted with "[<index>]"',
};

/** One sys_id, unanchored, for grammars that contain sys_ids (a list of them). */
export const SYS_ID_SOURCE = '[0-9a-fA-F]{32}';

/**
 * A ServiceNow record sys_id: exactly 32 hexadecimal characters. The SDK
 * interpolates the CI/CD `progressId` and `resultId` into the request path
 * unencoded (`api/sn_cicd/progress/${id}`, `api/sn_cicd/tests/test/results/${id}`),
 * so without this domain `../../../now/table/sys_user` turned a result read into a
 * GET of an arbitrary Table API path (verified on a live instance). The ids sent as
 * query parameters carry it too: each names one record, and anything else is a
 * mistake the instance would only report as "not found".
 */
export const SYS_ID_DOMAIN = {
  kind: 'pattern',
  regex: new RegExp(`^${SYS_ID_SOURCE}$`),
  expected: 'a sys_id: 32 hexadecimal characters',
} as const satisfies ArgumentDomain;

/**
 * A positive whole number (`>= 1`), for counts and timeouts the CLI forwards to
 * an HTTP client (undici treats `0` as "no timeout at all").
 */
export const POSITIVE_INTEGER_DOMAIN: ArgumentDomain = { kind: 'integer', min: 1 };

/** A non-negative whole number (`>= 0`), for zero-based pagination offsets. */
export const NON_NEGATIVE_INTEGER_DOMAIN: ArgumentDomain = { kind: 'integer', min: 0 };

/** Output formats declared by the SDK CLI commands that emit a machine envelope. */
const CLI_OUTPUT_FORMATS = ['json', 'raw'] as const;

/** The `output` argument of a command whose CLI emits a machine envelope (`--output`). */
export const OUTPUT_ARGUMENT: CommandArgument = {
  name: 'output',
  type: 'string',
  required: false,
  domain: { kind: 'choices', values: CLI_OUTPUT_FORMATS },
  description: `Output format: ${CLI_OUTPUT_FORMATS.map((f) => `"${f}"`).join(' or ')}. Defaults to "json" (machine-readable envelope).`,
};

/** What a failed call returns in place of the selected value. */
const SELECT_ON_FAILURE =
  'Applied by this tool to a successful (ok: true) envelope only; on a failure the full envelope is returned ' +
  'so the error stays visible (the CLI\'s own --select would print only null).';

/**
 * The `select` argument of a command that reads the CLI's JSON envelope. The
 * tool applies the path itself (`shapeEnvelopeResult`), to an `ok: true`
 * envelope only, and never forwards `--select`: the CLI applies that to a
 * failure envelope too and prints only the selected value, usually null.
 * @param lead What the path selects from, with examples
 * @param onFailure What a failed call returns instead (default: the full envelope)
 */
export function selectArgument(lead: string, onFailure: string = SELECT_ON_FAILURE): CommandArgument {
  return {
    name: 'select',
    type: 'string',
    required: false,
    domain: SELECT_PATH_DOMAIN,
    description: `${lead} ${onFailure}`,
  };
}
