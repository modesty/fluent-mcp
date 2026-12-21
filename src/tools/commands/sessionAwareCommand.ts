import {
  CommandArgument,
  CommandProcessor,
  CommandResult,
  CommandResultFactory,
  EnsureAuthValidated,
} from '../../utils/types.js';
import { BaseCLICommand, SdkInvocation } from './baseCommand.js';
import { SessionManager } from '../../utils/sessionManager.js';
import logger from '../../utils/logger.js';
import { getConfig, getProjectRootPath } from '../../config.js';
import { resolveProjectDirectory } from '../../utils/projectDirectory.js';
import { ENVELOPE_RUN_OPTIONS, shapeEnvelopeResult } from '../../utils/jsonSelect.js';
import { runnerTimeoutForResponseTimeout } from './responseTimeout.js';
import { cliOption } from './cliArgv.js';

export const WORKING_DIRECTORY_ARGUMENT: CommandArgument = {
  name: 'workingDirectory',
  type: 'string',
  required: false,
  description:
    'Absolute path to the Fluent project for this call. Overrides the initialized session and FLUENT_MCP_WORKING_DIR.',
};

export const AUTH_ARGUMENT: CommandArgument = {
  name: 'auth',
  type: 'string',
  required: false,
  description: 'Credential alias to use for authentication with instance (auto-injected from session if not provided)',
};

export const SOURCE_ARGUMENT: CommandArgument = {
  name: 'source',
  type: 'string',
  required: false,
  description: 'Path to the directory that contains package.json configuration',
};

/**
 * How `SessionAwareCLICommand.executeSdkCommand` runs one SDK subcommand: the
 * argv shape of {@link SdkInvocation} (the runner budget comes from
 * `resolveTimeoutMs`), plus auth, project and envelope handling.
 */
export interface ExecuteSdkOptions extends Omit<SdkInvocation, 'subcommand' | 'timeoutMs' | 'includeDebug'> {
  /** The SDK subcommand token(s), e.g. `'build'` or `['cicd', 'test', 'run']`. */
  subcommand: string | readonly string[];
  /** Require an auth alias up front and return `missingAuthResult()` when none resolves. */
  requireAuth?: boolean;
  /** Explicit working directory (skips `getWorkingDirectory` / `requiresProject`). */
  cwd?: string;
  /** Capture stdout whole and apply client-side `select` + bounding (`shapeEnvelopeResult`). */
  envelope?: { select?: unknown; raw?: boolean };
}

/**
 * The machine-output options of a command with `output` and `select`
 * (`OUTPUT_ARGUMENT`, `selectArgument`): the CLI prints its JSON envelope
 * (`--output`, "json" unless the caller asked for "raw"), and the tool applies
 * `select` to a successful envelope itself.
 */
export function machineOutputOptions(args: Record<string, unknown>): Pick<ExecuteSdkOptions, 'fixedFlags' | 'envelope'> {
  return {
    fixedFlags: [cliOption('--output', typeof args.output === 'string' ? args.output : 'json')],
    envelope: { select: args.select, raw: args.output === 'raw' },
  };
}

/**
 * Resolve the auth alias for a command that contacts an instance: the explicit
 * alias, else the session alias, else the alias that lazy validation of
 * `SN_INSTANCE_URL` stores in the session (undefined when there is none).
 */
export async function resolveAuthAlias(
  providedAuth: string | undefined,
  ensureAuthValidated: EnsureAuthValidated
): Promise<string | undefined> {
  if (providedAuth) {
    return providedAuth;
  }
  const sessionManager = SessionManager.getInstance();
  const sessionAuth = sessionManager.getAuthAlias();
  if (sessionAuth) {
    logger.debug(`Auto-injecting auth alias from session: ${sessionAuth}`);
    return sessionAuth;
  }

  await ensureAuthValidated();
  const validatedAuth = sessionManager.getAuthAlias();
  if (validatedAuth) {
    logger.debug(`Auto-injecting validated auth alias from session: ${validatedAuth}`);
  }
  return validatedAuth;
}

/**
 * Why lazy validation of `SN_INSTANCE_URL` left no alias, with its next step:
 * it failed (`validation_error`) or found no usable matching profile
 * (`not_authenticated`). `undefined` when validation was skipped (no
 * `SN_INSTANCE_URL`) or succeeded, so only an unconfigured server falls back
 * to the CLI default profile.
 */
function authValidationFailureMessage(): string | undefined {
  const validation = SessionManager.getInstance().getAuthValidationResult();
  if (validation?.status === 'validation_error' || validation?.status === 'not_authenticated') {
    return [validation.message, validation.actionRequired].filter(Boolean).join('\n\n');
  }
  return undefined;
}

/** The outcome of {@link resolveAuthOrFailure}: an alias, or why there is none. */
interface AuthResolution {
  alias?: string;
  /** Set when `SN_INSTANCE_URL` is configured but resolved no alias. */
  failure?: string;
}

/**
 * Resolve the auth alias as {@link resolveAuthAlias} does and, when none
 * resolves, report why lazy validation failed. A caller that would otherwise
 * run without `--auth` must stop on `failure`: the CLI would fall back to its
 * default profile, which may name an unrelated instance.
 */
export async function resolveAuthOrFailure(
  providedAuth: string | undefined,
  ensureAuthValidated: EnsureAuthValidated
): Promise<AuthResolution> {
  const alias = await resolveAuthAlias(providedAuth, ensureAuthValidated);
  return alias ? { alias } : { failure: authValidationFailureMessage() };
}

/**
 * Base class for commands that operate inside a Fluent project directory.
 * Extends BaseCLICommand and adds working directory handling, auth resolution, and timeout support.
 */
export abstract class SessionAwareCLICommand extends BaseCLICommand {
  constructor(
    commandProcessor: CommandProcessor,
    private readonly ensureAuthValidated: EnsureAuthValidated = async () => {}
  ) {
    super(commandProcessor);
  }

  /**
   * Resolve the Fluent project directory without guessing from process cwd or the
   * installed package location.
   *
   * Resolution order: explicit `workingDirectory` argument → initialized session
   * → `FLUENT_MCP_WORKING_DIR` → undefined (the caller turns that into an
   * actionable error).
   * @returns The working directory to use for the command
   */
  protected getWorkingDirectory(explicitWorkingDirectory?: unknown): string | undefined {
    // MCP clients commonly serialize an omitted optional value as null. Empty
    // strings have the same meaning for this optional context argument. Treat
    // both as absent so the documented fallback chain remains usable; any
    // other explicitly supplied value must still be validated and rejected.
    const hasExplicitWorkingDirectory = explicitWorkingDirectory !== undefined &&
      explicitWorkingDirectory !== null &&
      !(typeof explicitWorkingDirectory === 'string' && explicitWorkingDirectory.trim() === '');

    if (hasExplicitWorkingDirectory) {
      return resolveProjectDirectory(explicitWorkingDirectory, "'workingDirectory' tool argument");
    }

    const sessionManager = SessionManager.getInstance();
    const sessionDir = sessionManager.getWorkingDirectory();
    if (sessionDir) {
      const resolved = resolveProjectDirectory(sessionDir, 'initialized session');
      logger.debug(`Using session working directory: ${resolved}`);
      return resolved;
    }

    const configuredDir = getConfig().workingDirectory;
    if (configuredDir !== undefined) {
      const resolved = resolveProjectDirectory(configuredDir, 'FLUENT_MCP_WORKING_DIR');
      logger.debug(`Using FLUENT_MCP_WORKING_DIR: ${resolved}`);
      return resolved;
    }

    return undefined;
  }

  /**
   * Resolve the auth alias for a command that requires instance access: the
   * explicit value, else the session alias (lazily validated on first use).
   * @param providedAuth Explicit auth alias from command args
   * @returns The resolved auth alias, or undefined if none available
   */
  protected resolveAuthAlias(providedAuth?: string): Promise<string | undefined> {
    return resolveAuthAlias(providedAuth, this.ensureAuthValidated);
  }

  /**
   * The failure of an instance command that found no auth alias, naming the
   * ways to provide one.
   */
  protected missingAuthResult(): CommandResult {
    const failure = authValidationFailureMessage();
    if (failure) return CommandResultFactory.error(failure);
    return CommandResultFactory.error(
      `${this.name} requires authentication to a ServiceNow instance, but no credential alias was found. ` +
      "Pass 'auth' with a stored profile alias, or set SN_INSTANCE_URL so lazy validation can load a matching profile into the session. " +
      "Use the ServiceNow SDK 'now-sdk auth --add <instance>' command to create a profile."
    );
  }

  /**
   * Run one SDK subcommand with its validated arguments (see `execute()`)
   * mapped to CLI flags (`buildSdkArgv`).
   * Resolves auth from the session when `auth` is in `flags` but not in `args`,
   * and runs with the budget from `resolveTimeoutMs(args)`.
   *
   * A string flag config takes the argument's value (`--flag=value`). An object
   * config is a boolean flag: `true` emits the bare flag, and `false` emits the
   * yargs negation (`--no-<flag>`) only when marked `negatable`, the only way to
   * turn off a CLI flag that defaults to true. Without it, `false` emits nothing.
   * @param args The validated command arguments
   * @param options The subcommand, its flag map and positionals, and how it runs
   * @param signal Optional abort signal from the MCP client (kills the child on cancel)
   * @returns The command result
   */
  protected async executeSdkCommand(
    args: Record<string, unknown>,
    options: ExecuteSdkOptions,
    signal?: AbortSignal
  ): Promise<CommandResult> {
    const { requireAuth, cwd: explicitCwd, envelope, ...invocation } = options;

    // Resolve auth from the session when 'auth' is mapped (or required up front).
    // With SN_INSTANCE_URL configured, a failed validation stops the command before
    // spawn: without --auth the CLI would use its default profile, which may name an
    // unrelated instance. Without SN_INSTANCE_URL, an optional auth falls back to it.
    if (requireAuth || (invocation.flags && 'auth' in invocation.flags && !args.auth)) {
      const providedAuth = typeof args.auth === 'string' ? args.auth : undefined;
      const { alias, failure } = await resolveAuthOrFailure(providedAuth, this.ensureAuthValidated);
      if (alias) {
        args = { ...args, auth: alias };
      } else if (failure) {
        return CommandResultFactory.error(failure);
      } else if (requireAuth) {
        return this.missingAuthResult();
      }
    }

    let cwd: string;
    if (explicitCwd !== undefined) {
      cwd = explicitCwd;
    } else if (!this.requiresProject) {
      // The CLI resolves nothing from its cwd for this command, so the installed
      // package directory is a neutral cwd and no Fluent project is needed.
      cwd = getProjectRootPath();
    } else {
      try {
        const workingDirectory = this.getWorkingDirectory(args.workingDirectory);
        if (!workingDirectory) {
          return CommandResultFactory.error(
            "No Fluent project working directory is configured. Pass the 'workingDirectory' tool argument with an absolute path, run init_fluent_app to initialize the session, or set FLUENT_MCP_WORKING_DIR to an absolute path."
          );
        }
        cwd = workingDirectory;
      } catch (error) {
        return CommandResultFactory.fromError(error);
      }
    }

    let result: CommandResult;
    try {
      result = await this.runBundledSdk(args, {
        ...invocation,
        cwd,
        timeoutMs: this.resolveTimeoutMs(args),
        processOptions: envelope ? ENVELOPE_RUN_OPTIONS : invocation.processOptions,
      }, signal);
    } catch (error) {
      return CommandResultFactory.fromError(error);
    }

    return envelope ? shapeEnvelopeResult(result, envelope.select, envelope.raw) : result;
  }

  /**
   * Whether the CLI command works in a Fluent project. A command that reads
   * nothing from its cwd sets this to false: it declares no `workingDirectory`
   * argument and `executeSdkCommand` spawns it in the installed package directory.
   */
  protected readonly requiresProject: boolean = true;

  /**
   * The runner timeout for one invocation: the command's static timeoutMs,
   * extended past the instance waits a caller raised (`timeoutSeconds`,
   * `connectTimeoutSeconds`), so the runner never kills the child before the
   * CLI can report its own timeout. Only a command that declares those
   * arguments can receive them: the strict input schema rejects them elsewhere.
   * A command whose CLI wait has another shape (a polling `pollTimeout`, the
   * exec `timeoutMs`) overrides this. `FLUENT_MCP_COMMAND_TIMEOUT_MS` still
   * wins over the value returned here.
   * @param args The (validated) command arguments
   * @returns The timeout in milliseconds, or undefined for the runner default
   */
  protected resolveTimeoutMs(args: Record<string, unknown>): number | undefined {
    return this.timeoutMs === undefined
      ? undefined
      : runnerTimeoutForResponseTimeout(this.timeoutMs, args.timeoutSeconds, args.connectTimeoutSeconds);
  }
}
