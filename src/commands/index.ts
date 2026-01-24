/**
 * Command handlers module
 * Re-exports all command creation functions for centralized access
 */

import type * as vscode from "vscode";
import type { ITaskTreeProvider } from "../types.js";

// Import all command creators
import {
  createRefreshCommand,
  createToggleGroupCommand,
  createDebouncedRefresh,
} from "./viewCommands.js";

import {
  createRunTaskNewTerminalCommand,
  createRunTaskActiveTerminalCommand,
  createRunTaskFromListCommand,
} from "./taskCommands.js";

import { createOpenTaskDefinitionCommand } from "./definitionCommands.js";

// Re-export all
export { handleOperationError } from "./errorHandlers.js";
export {
  createRefreshCommand,
  createToggleGroupCommand,
  createDebouncedRefresh,
};
export {
  createRunTaskNewTerminalCommand,
  createRunTaskActiveTerminalCommand,
  createRunTaskFromListCommand,
};
export { createOpenTaskDefinitionCommand };

/**
 * Register all command handlers
 */
export function registerCommands(
  context: vscode.ExtensionContext,
  taskTreeProvider: ITaskTreeProvider,
): void {
  context.subscriptions.push(
    createRefreshCommand(taskTreeProvider),
    createRunTaskNewTerminalCommand(),
    createRunTaskActiveTerminalCommand(),
    createOpenTaskDefinitionCommand(),
    createRunTaskFromListCommand(taskTreeProvider),
    createToggleGroupCommand(taskTreeProvider),
  );
}
