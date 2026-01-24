import * as vscode from "vscode";
import { log, showInfo, showWarning, showError } from "./index.js";

/**
 * Task definition in tasks.json
 */
export interface TaskJsonDefinition {
  label: string;
  type?: string;
  command?: string;
  group?: string | { kind: string; isDefault?: boolean };
  [key: string]: unknown;
}

/**
 * Structure of tasks.json
 */
export interface TasksJsonContent {
  version?: string;
  tasks?: TaskJsonDefinition[];
  [key: string]: unknown;
}

/**
 * Interface for tasks.json manipulation service
 */
export interface ITasksJsonService extends vscode.Disposable {
  /**
   * Get the tasks.json URI for a workspace folder
   */
  getTasksJsonUri(workspaceFolder: vscode.WorkspaceFolder): vscode.Uri;

  /**
   * Read and parse tasks.json
   */
  readTasksJson(
    workspaceFolder: vscode.WorkspaceFolder,
  ): Promise<TasksJsonContent | null>;

  /**
   * Write tasks.json with automatic backup
   */
  writeTasksJson(
    workspaceFolder: vscode.WorkspaceFolder,
    content: TasksJsonContent,
  ): Promise<boolean>;

  /**
   * Create a backup of tasks.json
   */
  createBackup(workspaceFolder: vscode.WorkspaceFolder): Promise<boolean>;

  /**
   * Restore tasks.json from backup
   */
  restoreFromBackup(workspaceFolder: vscode.WorkspaceFolder): Promise<boolean>;

  /**
   * Check if backup exists
   */
  hasBackup(workspaceFolder: vscode.WorkspaceFolder): Promise<boolean>;

  /**
   * Move a task to a different position within the same or different group
   */
  moveTask(
    workspaceFolder: vscode.WorkspaceFolder,
    taskLabel: string,
    targetGroup: string | undefined,
    targetIndex: number,
  ): Promise<boolean>;

  /**
   * Reorder tasks within a group
   */
  reorderTask(
    workspaceFolder: vscode.WorkspaceFolder,
    taskLabel: string,
    targetIndex: number,
  ): Promise<boolean>;

  /**
   * Move a task after another task (for drag and drop reordering)
   */
  moveTaskAfter(
    workspaceFolder: vscode.WorkspaceFolder,
    taskLabel: string,
    afterTaskLabel: string,
    targetGroup: string | undefined,
  ): Promise<boolean>;

  /**
   * Get the order of task labels from tasks.json
   */
  getTaskOrder(workspaceFolder: vscode.WorkspaceFolder): Promise<string[]>;
}

const BACKUP_SUFFIX = ".backup";

/**
 * Service for manipulating tasks.json files
 */
export class TasksJsonService implements ITasksJsonService {
  private readonly jsonParser: {
    parseJsonc: (text: string) => unknown;
  };

  constructor() {
    // Use dynamic import pattern to avoid circular dependency
    this.jsonParser = {
      parseJsonc: (text: string): unknown => {
        // Simple JSONC parser - remove comments
        const withoutComments = text
          .replace(/\/\*[\s\S]*?\*\//g, "") // Multi-line comments
          .replace(/\/\/.*$/gm, ""); // Single-line comments
        try {
          return JSON.parse(withoutComments);
        } catch {
          return undefined;
        }
      },
    };
  }

  getTasksJsonUri(workspaceFolder: vscode.WorkspaceFolder): vscode.Uri {
    return vscode.Uri.joinPath(workspaceFolder.uri, ".vscode", "tasks.json");
  }

  private getBackupUri(workspaceFolder: vscode.WorkspaceFolder): vscode.Uri {
    return vscode.Uri.joinPath(
      workspaceFolder.uri,
      ".vscode",
      `tasks.json${BACKUP_SUFFIX}`,
    );
  }

  async readTasksJson(
    workspaceFolder: vscode.WorkspaceFolder,
  ): Promise<TasksJsonContent | null> {
    const uri = this.getTasksJsonUri(workspaceFolder);
    try {
      const content = await vscode.workspace.fs.readFile(uri);
      const text = new TextDecoder().decode(content);
      const parsed = this.jsonParser.parseJsonc(text);
      if (
        parsed !== null &&
        parsed !== undefined &&
        typeof parsed === "object"
      ) {
        return parsed as TasksJsonContent;
      }
      return null;
    } catch {
      return null;
    }
  }

  async writeTasksJson(
    workspaceFolder: vscode.WorkspaceFolder,
    content: TasksJsonContent,
  ): Promise<boolean> {
    const uri = this.getTasksJsonUri(workspaceFolder);

    try {
      // Create backup first
      await this.createBackup(workspaceFolder);

      // Write new content with pretty formatting
      const jsonText = JSON.stringify(content, null, 2);
      const encoder = new TextEncoder();
      await vscode.workspace.fs.writeFile(uri, encoder.encode(jsonText));

      log(vscode.l10n.t("log.tasksJsonUpdated"));
      return true;
    } catch (error) {
      showError(vscode.l10n.t("message.failedToWriteTasksJson"));
      console.error("[TasksJsonService] Write error:", error);
      return false;
    }
  }

  async createBackup(
    workspaceFolder: vscode.WorkspaceFolder,
  ): Promise<boolean> {
    const sourceUri = this.getTasksJsonUri(workspaceFolder);
    const backupUri = this.getBackupUri(workspaceFolder);

    try {
      const content = await vscode.workspace.fs.readFile(sourceUri);
      await vscode.workspace.fs.writeFile(backupUri, content);
      log(vscode.l10n.t("log.backupCreated"));
      return true;
    } catch {
      // Source file may not exist
      return false;
    }
  }

  async restoreFromBackup(
    workspaceFolder: vscode.WorkspaceFolder,
  ): Promise<boolean> {
    const sourceUri = this.getTasksJsonUri(workspaceFolder);
    const backupUri = this.getBackupUri(workspaceFolder);

    try {
      // Check if backup exists
      const backupExists = await this.hasBackup(workspaceFolder);
      if (!backupExists) {
        showWarning(vscode.l10n.t("message.noBackupFound"));
        return false;
      }

      // Read backup content
      const content = await vscode.workspace.fs.readFile(backupUri);

      // Write to tasks.json
      await vscode.workspace.fs.writeFile(sourceUri, content);

      log(vscode.l10n.t("log.restoredFromBackup"));
      showInfo(vscode.l10n.t("message.restoredFromBackup"));
      return true;
    } catch (error) {
      showError(vscode.l10n.t("message.failedToRestore"));
      console.error("[TasksJsonService] Restore error:", error);
      return false;
    }
  }

  async hasBackup(workspaceFolder: vscode.WorkspaceFolder): Promise<boolean> {
    const backupUri = this.getBackupUri(workspaceFolder);
    try {
      await vscode.workspace.fs.stat(backupUri);
      return true;
    } catch {
      return false;
    }
  }

  async moveTask(
    workspaceFolder: vscode.WorkspaceFolder,
    taskLabel: string,
    targetGroup: string | undefined,
    targetIndex: number,
  ): Promise<boolean> {
    const content = await this.readTasksJson(workspaceFolder);
    if (!content?.tasks) {
      return false;
    }

    // Find the task
    const taskIndex = content.tasks.findIndex((t) => t.label === taskLabel);
    if (taskIndex === -1) {
      showWarning(vscode.l10n.t("message.taskNotFound", taskLabel));
      return false;
    }

    // Get the task and remove from current position
    const task = content.tasks[taskIndex];
    if (!task) {
      return false;
    }

    content.tasks.splice(taskIndex, 1);

    // Update group if specified
    if (targetGroup !== undefined) {
      if (targetGroup === "None" || targetGroup === "") {
        // Remove group
        delete task.group;
      } else {
        // Set new group
        task.group = targetGroup.toLowerCase();
      }
    }

    // Insert at target position (-1 means append to end)
    const insertIndex =
      targetIndex < 0
        ? content.tasks.length
        : Math.max(0, Math.min(targetIndex, content.tasks.length));
    content.tasks.splice(insertIndex, 0, task);

    return this.writeTasksJson(workspaceFolder, content);
  }

  async reorderTask(
    workspaceFolder: vscode.WorkspaceFolder,
    taskLabel: string,
    targetIndex: number,
  ): Promise<boolean> {
    return this.moveTask(workspaceFolder, taskLabel, undefined, targetIndex);
  }

  async moveTaskAfter(
    workspaceFolder: vscode.WorkspaceFolder,
    taskLabel: string,
    afterTaskLabel: string,
    targetGroup: string | undefined,
  ): Promise<boolean> {
    const content = await this.readTasksJson(workspaceFolder);
    if (!content?.tasks) {
      return false;
    }

    // Find the source task
    const sourceIndex = content.tasks.findIndex((t) => t.label === taskLabel);
    if (sourceIndex === -1) {
      showWarning(vscode.l10n.t("message.taskNotFound", taskLabel));
      return false;
    }

    // Find the target task (the one we want to insert after)
    const afterIndex = content.tasks.findIndex(
      (t) => t.label === afterTaskLabel,
    );
    if (afterIndex === -1) {
      showWarning(vscode.l10n.t("message.taskNotFound", afterTaskLabel));
      return false;
    }

    // Get the source task and remove from current position
    const task = content.tasks[sourceIndex];
    if (!task) {
      return false;
    }

    content.tasks.splice(sourceIndex, 1);

    // Update group if specified
    if (targetGroup !== undefined) {
      if (targetGroup === "None" || targetGroup === "") {
        delete task.group;
      } else {
        task.group = targetGroup.toLowerCase();
      }
    }

    // Recalculate afterIndex since we removed the source task
    const newAfterIndex = content.tasks.findIndex(
      (t) => t.label === afterTaskLabel,
    );
    if (newAfterIndex === -1) {
      // afterTask was removed (shouldn't happen), insert at end
      content.tasks.push(task);
    } else {
      // Insert before the target task (at target's position)
      content.tasks.splice(newAfterIndex, 0, task);
    }

    return this.writeTasksJson(workspaceFolder, content);
  }

  async getTaskOrder(
    workspaceFolder: vscode.WorkspaceFolder,
  ): Promise<string[]> {
    const content = await this.readTasksJson(workspaceFolder);
    if (!content?.tasks) {
      return [];
    }
    return content.tasks.map((t) => t.label);
  }

  dispose(): void {
    // No resources to dispose
  }
}
