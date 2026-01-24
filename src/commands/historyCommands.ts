import * as vscode from "vscode";
import { COMMANDS } from "../constants.js";
import type { ITaskHistoryService } from "../services/TaskHistoryService.js";
import type { IGroupOrderService } from "../services/GroupOrderService.js";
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
