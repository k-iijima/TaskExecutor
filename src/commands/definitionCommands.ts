import * as vscode from "vscode";
import {
  hasErrorCode,
  validateTaskScope,
  getTaskFromArgWithWarning,
} from "../validators.js";
import { COMMANDS, FS_ERROR_CODES } from "../constants.js";
import { log, showWarning, getJsonParserService } from "../services/index.js";
import { handleOperationError } from "./errorHandlers.js";

/**
 * Handle file system errors with specific messages for common cases
 */
function handleFileSystemError(error: unknown, fileName: string): void {
  if (hasErrorCode(error)) {
    if (
      error.code === FS_ERROR_CODES.FILE_NOT_FOUND ||
      error.code === FS_ERROR_CODES.ENOENT
    ) {
      const message = vscode.l10n.t("message.tasksJsonNotFound");
      log(vscode.l10n.t("log.fileNotFound", fileName), "warn");
      showWarning(message);
      return;
    }
  }
  handleOperationError(
    vscode.l10n.t("message.cannotAccessFile", fileName),
    error,
    "warn",
  );
}

/**
 * Create the open task definition command handler
 */
export function createOpenTaskDefinitionCommand(): vscode.Disposable {
  return vscode.commands.registerCommand(
    COMMANDS.OPEN_DEFINITION,
    async (taskArg: unknown) => {
      const task = getTaskFromArgWithWarning(taskArg, {
        showWarningOnInvalid: true,
        log,
      });
      if (!task) {
        if (taskArg !== undefined) {
          showWarning(vscode.l10n.t("message.invalidTaskSelection"));
        }
        return;
      }

      try {
        const scopeResult = validateTaskScope(task.scope);

        if (!scopeResult.isValid) {
          log(
            vscode.l10n.t("log.cannotOpenTaskDefinition", scopeResult.reason),
            "warn",
          );
          showWarning(scopeResult.reason);
          return;
        }

        const workspaceFolder = scopeResult.workspaceFolder;
        const tasksJsonPath = vscode.Uri.joinPath(
          workspaceFolder.uri,
          ".vscode",
          "tasks.json",
        );

        try {
          await vscode.workspace.fs.stat(tasksJsonPath);
        } catch (error) {
          handleFileSystemError(error, "tasks.json");
          return;
        }

        const document = await vscode.workspace.openTextDocument(tasksJsonPath);
        const editor = await vscode.window.showTextDocument(document);

        // Use JsonParserService to find task position
        const position = getJsonParserService().findTaskPosition(
          document,
          task.name,
        );

        if (position) {
          editor.selection = new vscode.Selection(position, position);
          editor.revealRange(
            new vscode.Range(position, position),
            vscode.TextEditorRevealType.InCenter,
          );
        }

        log(vscode.l10n.t("log.taskOpenedDefinition", task.name));
      } catch (error) {
        handleOperationError(
          vscode.l10n.t("message.failedToOpenTaskDefinition"),
          error,
        );
      }
    },
  );
}
