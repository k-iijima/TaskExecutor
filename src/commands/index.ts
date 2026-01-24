/**
 * Command handlers module
 * Re-exports all command creation functions for centralized access
 */

import type * as vscode from "vscode";
import type { ITaskTreeProvider } from "../types.js";
import type { ITaskHistoryService } from "../services/TaskHistoryService.js";
import type { IGroupOrderService } from "../services/GroupOrderService.js";
import type { ITasksJsonService } from "../services/TasksJsonService.js";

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

import {
  createToggleFavoriteCommand,
  createClearRecentTasksCommand,
  createResetGroupOrderCommand,
  createRestoreTasksJsonCommand,
} from "./historyCommands.js";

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
export {
  createToggleFavoriteCommand,
  createClearRecentTasksCommand,
  createResetGroupOrderCommand,
  createRestoreTasksJsonCommand,
};

/**
 * Register all command handlers
 */
export function registerCommands(
  context: vscode.ExtensionContext,
  taskTreeProvider: ITaskTreeProvider,
  historyService?: ITaskHistoryService,
  groupOrderService?: IGroupOrderService,
  tasksJsonService?: ITasksJsonService,
): void {
  context.subscriptions.push(
    createRefreshCommand(taskTreeProvider),
    createRunTaskNewTerminalCommand(historyService),
    createRunTaskActiveTerminalCommand(historyService),
    createOpenTaskDefinitionCommand(),
    createRunTaskFromListCommand(taskTreeProvider, historyService),
    createToggleGroupCommand(taskTreeProvider),
  );

  // Register history-related commands if history service is provided
  if (historyService) {
    context.subscriptions.push(
      createToggleFavoriteCommand(historyService),
      createClearRecentTasksCommand(historyService),
    );
  }

  // Register group order commands if service is provided
  if (groupOrderService) {
    context.subscriptions.push(createResetGroupOrderCommand(groupOrderService));
  }

  // Register tasks.json service commands if service is provided
  if (tasksJsonService) {
    context.subscriptions.push(createRestoreTasksJsonCommand(tasksJsonService));
  }
}
