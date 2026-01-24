import * as vscode from "vscode";
import { COMMANDS } from "../constants.js";
import type { ITaskHistoryService } from "../services/TaskHistoryService.js";
import type { IGroupOrderService } from "../services/GroupOrderService.js";
import type { ITasksJsonService } from "../services/TasksJsonService.js";
import { getTaskFromArgWithWarning } from "../validators.js";
import { log, showInfo, showWarning } from "../services/index.js";

/**
 * Create the toggle favorite command handler
 */
export function createToggleFavoriteCommand(
  historyService: ITaskHistoryService,
): vscode.Disposable {
  return vscode.commands.registerCommand(
    COMMANDS.TOGGLE_FAVORITE,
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

      await historyService.toggleFavorite(task);
      const isFavorite = historyService.isFavorite(task);
      const message = isFavorite
        ? vscode.l10n.t("message.addedToFavorites", task.name)
        : vscode.l10n.t("message.removedFromFavorites", task.name);
      log(message);
      showInfo(message);
    },
  );
}

/**
 * Create the clear recent tasks command handler
 */
export function createClearRecentTasksCommand(
  historyService: ITaskHistoryService,
): vscode.Disposable {
  return vscode.commands.registerCommand(COMMANDS.CLEAR_RECENT, async () => {
    await historyService.clearRecentTasks();
    const message = vscode.l10n.t("message.recentTasksCleared");
    log(message);
    showInfo(message);
  });
}

/**
 * Create the reset group order command handler
 */
export function createResetGroupOrderCommand(
  groupOrderService: IGroupOrderService,
): vscode.Disposable {
  return vscode.commands.registerCommand(
    COMMANDS.RESET_GROUP_ORDER,
    async () => {
      await groupOrderService.resetToDefault();
      const message = vscode.l10n.t("message.groupOrderReset");
      log(message);
      showInfo(message);
    },
  );
}

/**
 * Create the restore tasks.json from backup command handler
 */
export function createRestoreTasksJsonCommand(
  tasksJsonService: ITasksJsonService,
): vscode.Disposable {
  return vscode.commands.registerCommand(
    COMMANDS.RESTORE_TASKS_JSON,
    async () => {
      const workspaceFolders = vscode.workspace.workspaceFolders;
      if (!workspaceFolders || workspaceFolders.length === 0) {
        showWarning(vscode.l10n.t("message.noWorkspaceFolder"));
        return;
      }

      // If multiple workspace folders, let user choose
      let folder: vscode.WorkspaceFolder;
      if (workspaceFolders.length === 1) {
        const firstFolder = workspaceFolders[0];
        if (!firstFolder) {
          showWarning(vscode.l10n.t("message.noWorkspaceFolder"));
          return;
        }
        folder = firstFolder;
      } else {
        const selected = await vscode.window.showWorkspaceFolderPick({
          placeHolder: vscode.l10n.t("message.selectWorkspaceFolder"),
        });
        if (!selected) {
          return;
        }
        folder = selected;
      }

      // Check if backup exists
      const hasBackup = await tasksJsonService.hasBackup(folder);
      if (!hasBackup) {
        showWarning(vscode.l10n.t("message.noBackupFound"));
        return;
      }

      // Confirm restore
      const confirm = await vscode.window.showWarningMessage(
        vscode.l10n.t("message.confirmRestore"),
        { modal: true },
        vscode.l10n.t("button.restore"),
      );

      if (confirm) {
        await tasksJsonService.restoreFromBackup(folder);
      }
    },
  );
}
