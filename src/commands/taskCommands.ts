import * as vscode from "vscode";
import { getShellCommand } from "../utils.js";
import { getTaskFromArgWithWarning } from "../validators.js";
import { COMMANDS, TERMINAL_NAME } from "../constants.js";
import type { ITaskTreeProvider } from "../types.js";
import type { ITaskHistoryService } from "../services/TaskHistoryService.js";
import { log, showInfo, showWarning } from "../services/index.js";
import { handleOperationError } from "./errorHandlers.js";

/**
 * Create the run task in new terminal command handler
 */
export function createRunTaskNewTerminalCommand(
  historyService?: ITaskHistoryService,
): vscode.Disposable {
  return vscode.commands.registerCommand(
    COMMANDS.RUN_NEW_TERMINAL,
    async (taskOrItem: unknown) => {
      const task = getTaskFromArgWithWarning(taskOrItem, {
        showWarningOnInvalid: true,
        log,
      });
      if (!task) {
        if (taskOrItem !== undefined) {
          showWarning(vscode.l10n.t("message.invalidTaskSelection"));
        }
        return;
      }
      try {
        await vscode.tasks.executeTask(task);
        await historyService?.recordRecentTask(task);
        log(vscode.l10n.t("log.taskStartedNewTerminal", task.name));
        showInfo(vscode.l10n.t("message.taskStartedNewTerminal", task.name));
      } catch (error) {
        handleOperationError(
          vscode.l10n.t("message.failedToRunTask", task.name),
          error,
        );
      }
    },
  );
}

/**
 * Create the run task in active terminal command handler
 */
export function createRunTaskActiveTerminalCommand(
  historyService?: ITaskHistoryService,
): vscode.Disposable {
  return vscode.commands.registerCommand(
    COMMANDS.RUN_ACTIVE_TERMINAL,
    async (taskOrItem: unknown) => {
      const task = getTaskFromArgWithWarning(taskOrItem, {
        showWarningOnInvalid: true,
        log,
      });
      if (!task) {
        if (taskOrItem !== undefined) {
          showWarning(vscode.l10n.t("message.invalidTaskSelection"));
        }
        return;
      }

      const command = getShellCommand(task);
      if (!command) {
        log(vscode.l10n.t("log.taskNoShellCommand", task.name), "warn");
        showWarning(vscode.l10n.t("message.noShellCommand"));
        return;
      }

      try {
        const terminal =
          vscode.window.terminals.find((t) => t.name === TERMINAL_NAME) ??
          vscode.window.createTerminal(TERMINAL_NAME);
        terminal.show();
        terminal.sendText(command);
        await historyService?.recordRecentTask(task);
        log(vscode.l10n.t("log.taskSentToTerminal", task.name));
        showInfo(vscode.l10n.t("message.taskSentToTerminal", task.name));
      } catch (error) {
        handleOperationError(
          vscode.l10n.t("message.failedToSendToTerminal", task.name),
          error,
        );
      }
    },
  );
}

/**
 * Create the run task from QuickPick list command handler
 */
export function createRunTaskFromListCommand(
  taskTreeProvider?: ITaskTreeProvider,
  historyService?: ITaskHistoryService,
): vscode.Disposable {
  return vscode.commands.registerCommand(COMMANDS.RUN_FROM_LIST, async () => {
    const tasks = taskTreeProvider
      ? await taskTreeProvider.getTasks()
      : await vscode.tasks.fetchTasks();

    if (tasks.length === 0) {
      log(vscode.l10n.t("log.noTasksFound"));
      showInfo(vscode.l10n.t("message.noTasksFound"));
      return;
    }

    interface TaskQuickPickItem extends vscode.QuickPickItem {
      task: vscode.Task;
    }

    const items: TaskQuickPickItem[] = tasks.map((task) => ({
      label: task.name,
      description: task.source,
      detail: task.definition.type
        ? `${vscode.l10n.t("tooltip.type")}: ${task.definition.type}`
        : "",
      task: task,
    }));

    const selected = await vscode.window.showQuickPick(items, {
      placeHolder: vscode.l10n.t("message.selectTaskToRun"),
      matchOnDescription: true,
      matchOnDetail: true,
    });

    if (selected !== undefined) {
      try {
        await vscode.tasks.executeTask(selected.task);
        await historyService?.recordRecentTask(selected.task);
        log(vscode.l10n.t("log.taskStartedFromList", selected.task.name));
        showInfo(vscode.l10n.t("message.taskStarted", selected.task.name));
      } catch (error) {
        handleOperationError(
          vscode.l10n.t("message.failedToRunTask", selected.task.name),
          error,
        );
      }
    }
  });
}
