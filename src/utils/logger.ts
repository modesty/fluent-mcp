/**
 * Logger utility for the MCP server
 * Outputs structured logs to stderr without interfering with MCP's stdout transport.
 */

import { getConfig } from '../config.js';
import { format } from 'node:util';
import { toError } from './errors.js';

// Log levels enum - RFC 5424 severity level names, which FLUENT_MCP_LOG_LEVEL accepts
export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  NOTICE = 'notice',
  WARNING = 'warning',
  WARN = 'warning',    // Alias for WARNING
  ERROR = 'error',
  CRITICAL = 'critical',
  ALERT = 'alert',
  EMERGENCY = 'emergency',
}

// Level priorities - higher number means more severe
// Note: WARN and WARNING both map to 'warning', so only one entry needed
const logLevelPriority: Record<string, number> = {
  [LogLevel.DEBUG]: 0,
  [LogLevel.INFO]: 1,
  [LogLevel.NOTICE]: 2,
  [LogLevel.WARNING]: 3, // WARN also maps to 'warning'
  [LogLevel.ERROR]: 4,
  [LogLevel.CRITICAL]: 5,
  [LogLevel.ALERT]: 6,
  [LogLevel.EMERGENCY]: 7,
};

/**
 * Read a configured minimum level (`FLUENT_MCP_LOG_LEVEL`): case-insensitive,
 * with `warn` accepted for `warning`.
 * @param raw The configured value
 * @returns The level, or undefined when the value names no level
 */
export function parseLogLevel(raw: string | undefined): LogLevel | undefined {
  const name = raw?.trim().toLowerCase();
  if (!name) return undefined;
  const level = name === 'warn' ? LogLevel.WARNING : name;
  // Own keys only: `in` also accepted inherited names (constructor, __proto__,
  // toString), which have no priority, so every line, errors too, was dropped.
  return Object.hasOwn(logLevelPriority, level) ? (level as LogLevel) : undefined;
}

/**
 * Logger class that writes structured lines to stderr.
 */
export class Logger {
  private readonly logLevel: LogLevel;

  constructor() {
    const configured = getConfig().logLevel;
    const level = parseLogLevel(configured);
    // An unknown value used to be kept as is, so no level compared at or above
    // it and every line was dropped (FLUENT_MCP_LOG_LEVEL=warn silenced the server).
    this.logLevel = level ?? LogLevel.INFO;
    if (level === undefined && configured?.trim()) {
      this.warn(`Unknown FLUENT_MCP_LOG_LEVEL "${configured}"; using "info". Levels: ${Object.keys(logLevelPriority).join(', ')}.`);
    }
  }

  /**
   * Write one line to stderr when the level is at or above the configured
   * minimum: `[<ISO timestamp>] [<LEVEL>]: <message> <JSON context>`. All
   * level-specific methods delegate to this.
   */
  private logAtLevel(level: LogLevel, message: string, context?: Record<string, unknown>): void {
    if (logLevelPriority[level] < logLevelPriority[this.logLevel]) return;
    process.stderr.write(
      `[${new Date().toISOString()}] [${level.toUpperCase()}]: ${message} ${JSON.stringify(context || {})}\n`
    );
  }

  /**
   * Log a message at the debug level
   */
  public debug(message: string, context?: Record<string, unknown>): void {
    this.logAtLevel(LogLevel.DEBUG, message, context);
  }

  /**
   * Log a message at the info level
   */
  public info(message: string, context?: Record<string, unknown>): void {
    this.logAtLevel(LogLevel.INFO, message, context);
  }

  /**
   * Log a message at the notice level
   */
  public notice(message: string, context?: Record<string, unknown>): void {
    this.logAtLevel(LogLevel.NOTICE, message, context);
  }

  /**
   * Log a message at the warn level
   */
  public warn(message: string, context?: Record<string, unknown>): void {
    this.logAtLevel(LogLevel.WARN, message, context);
  }

  /**
   * Log a message at the error level. A thrown value is logged with its name,
   * message and stack, after the context; a non-Error value is logged as an
   * Error with its string.
   */
  public error(message: string, error?: unknown, context?: Record<string, unknown>): void {
    const errorContext: Record<string, unknown> = { ...(context || {}) };
    if (error !== undefined) {
      const { message: errorMessage, name, stack } = toError(error);
      errorContext.error = { message: errorMessage, name, stack };
    }
    this.logAtLevel(LogLevel.ERROR, message, errorContext);
  }
}

// Create a singleton logger instance for the application
const logger = new Logger();

/**
 * The sink the MCP SDK writes its own diagnostics to (`McpServerOptions.logger`,
 * MCP SDK 2.5.0+). Its default is `console`, whose `debug` writes to stdout, the
 * JSON-RPC channel of a stdio server; this routes both levels to the structured
 * stderr log instead.
 */
export const sdkLogger = {
  debug: (...args: unknown[]): void => logger.debug(format(...args)),
  warn: (...args: unknown[]): void => logger.warn(format(...args)),
};

export default logger;
