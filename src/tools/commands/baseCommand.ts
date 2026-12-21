import { CLICommand, CommandArgument, CommandProcessor, CommandResult, CommandResultFactory, ProcessRunOptions } from '../../utils/types.js';
import { validateCommandArgs } from '../toolSchema.js';
import { resolveSdkCli } from '../../utils/sdkCli.js';
import { getProjectRootPath } from '../../config.js';
import { buildSdkArgv, BuildSdkArgvOptions } from './cliArgv.js';

/**
 * One run of the bundled `now-sdk` CLI: the argv shape (`buildSdkArgv`) plus
 * where and how long it runs.
 */
export interface SdkInvocation extends Omit<BuildSdkArgvOptions, 'baseArgs' | 'args'> {
  /** Working directory to run in; defaults to the neutral package root. */
  cwd?: string;
  /** Timeout in ms; defaults to `this.timeoutMs`. */
  timeoutMs?: number;
  processOptions?: ProcessRunOptions;
}

/** The `debug` argument, which `buildSdkArgv` maps to `--debug`. */
export const DEBUG_ARGUMENT: CommandArgument = {
  name: 'debug',
  type: 'boolean',
  required: false,
  description: 'Print debug output',
};

/**
 * Base abstract class for all CLI commands. `execute()` is a template method:
 * it validates the arguments once, then runs the command.
 */
export abstract class BaseCLICommand implements CLICommand {
  abstract name: string;
  abstract description: string;
  abstract arguments: CommandArgument[];
  timeoutMs?: number;

  constructor(protected commandProcessor: CommandProcessor) { }

  /**
   * Validate the arguments, then run the command. A rejected argument is a
   * failed result (exit 1), like every other failure the command reports, and
   * nothing has been spawned or contacted.
   */
  async execute(args: Record<string, unknown>, signal?: AbortSignal): Promise<CommandResult> {
    try {
      this.validateArgs(args);
    } catch (error) {
      return CommandResultFactory.fromError(error);
    }
    return this.run(args, signal);
  }

  /**
   * Run the command with arguments that passed {@link validateArgs}.
   * @param args The validated arguments
   * @param signal Optional abort signal from the MCP client (kills the child on cancel)
   */
  protected abstract run(args: Record<string, unknown>, signal?: AbortSignal): Promise<CommandResult>;

  /**
   * Validate the arguments with the command's input schema: the same one
   * `tools/call` enforces (required arguments, types, each argument's domain,
   * and no control characters in plain text). A caller that reaches `execute()`
   * directly, such as the internal `AuthCommand` run, is held to the same
   * contract. A command overrides this to add the rules that span arguments.
   * There is no shell-metacharacter check: the executor spawns
   * shell-free, every option is one `--flag=value` entry (`cliOption`), and the
   * one path a shell sees shell-escapes every entry (`CLICmdWriter`).
   * @param args The arguments to validate
   * @throws Error naming the first rule an argument breaks
   */
  protected validateArgs(args: Record<string, unknown>): void {
    validateCommandArgs(this, args);
  }

  /**
   * Resolve the bundled `now-sdk` CLI, assemble argv via `buildSdkArgv`, and
   * invoke `commandProcessor.process`. Defaults cwd to the neutral package root
   * for commands that do not depend on a Fluent project.
   */
  protected runBundledSdk(
    args: Record<string, unknown>,
    invocation: SdkInvocation,
    signal?: AbortSignal
  ): Promise<CommandResult> {
    const { command, baseArgs } = resolveSdkCli();
    return this.commandProcessor.process(
      command,
      buildSdkArgv({ ...invocation, baseArgs, args }),
      invocation.cwd ?? getProjectRootPath(),
      invocation.timeoutMs ?? this.timeoutMs,
      signal,
      invocation.processOptions
    );
  }
}
