import * as vscode from "vscode";
import type { IConfigService } from "./ConfigService.js";
import type { IDisposable, LogLevel } from "../types.js";
import { OUTPUT_CHANNEL_NAME, LOG_PREFIX_PAD } from "../constants.js";

/**
 * Interface for logging service
 */
export interface ILoggingService extends IDisposable {
  log(message: string, level?: LogLevel): void;
  logError(context: string, error: unknown, level?: "error" | "warn"): void;
  getOutputChannel(): vscode.OutputChannel;
}

/**
 * Centralized logging service for the extension
 * Manages the output channel and provides consistent log formatting
 */
export class LoggingService implements ILoggingService {
  private outputChannel: vscode.OutputChannel | undefined;
  private readonly configService: IConfigService;

  constructor(configService: IConfigService) {
    this.configService = configService;
  }

  /**
   * Get or create the output channel
   * @returns The output channel instance
   */
  getOutputChannel(): vscode.OutputChannel {
    this.outputChannel ??=
      vscode.window.createOutputChannel(OUTPUT_CHANNEL_NAME);
    return this.outputChannel;
  }

  /**
   * Log a message to the output channel
   * @param message - The message to log
   * @param level - The log level (info, warn, error, debug)
   */
  log(message: string, level: LogLevel = "info"): void {
    // Skip debug messages if debug logging is disabled
    if (level === "debug") {
      // Runtime check - configService.get returns actual config value
      if (!this.configService.get("DEBUG_LOG")) {
        return;
      }
    }
    const timestamp = new Date().toISOString();
    const prefix = level.toUpperCase().padEnd(LOG_PREFIX_PAD);
    this.getOutputChannel().appendLine(`[${timestamp}] [${prefix}] ${message}`);
  }

  /**
   * Log an error with consistent formatting
   * @param context - Description of the operation that failed
   * @param error - The error that occurred
   * @param level - Log level ('error' or 'warn')
   */
  logError(
    context: string,
    error: unknown,
    level: "error" | "warn" = "error",
  ): void {
    const errorMessage = formatError(error);
    this.log(`${context}: ${errorMessage}`, level);
  }

  /**
   * Dispose of the output channel
   */
  dispose(): void {
    if (this.outputChannel !== undefined) {
      this.outputChannel.dispose();
      this.outputChannel = undefined;
    }
  }
}

/**
 * Format error message safely, handling both Error objects and unknown types
 * @param error - The error to format
 * @returns A string representation of the error
 */
export function formatError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}
