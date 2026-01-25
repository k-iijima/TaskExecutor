import * as vscode from "vscode";
import { log, showInfo, showWarning, showError } from "./index.js";

/**
 * Task definition in tasks.json
 */
export interface TaskJsonDefinition {
  label?: string;
  type?: string;
  command?: string;
  script?: string; // For npm tasks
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
   * Move a task before another task (for drag and drop reordering)
   */
  moveTaskBefore(
    workspaceFolder: vscode.WorkspaceFolder,
    taskLabel: string,
    beforeTaskLabel: string,
    targetGroup: string | undefined,
  ): Promise<boolean>;

  /**
   * Get the order of task labels from tasks.json
   */
  getTaskOrder(workspaceFolder: vscode.WorkspaceFolder): Promise<string[]>;

  /**
   * Get a map of task labels to their group names from tasks.json
   * This allows overriding the group information from fetchTasks()
   */
  getTaskGroupMap(
    workspaceFolder: vscode.WorkspaceFolder,
  ): Promise<Map<string, string | undefined>>;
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

    // Find the task using flexible matching
    const taskIndex = this.findTaskIndex(content.tasks, taskLabel);
    if (taskIndex === -1) {
      showWarning(
        vscode.l10n.t("message.autoDetectedTaskCannotMove", taskLabel),
      );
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

    const success = await this.writeTasksJson(workspaceFolder, content);
    if (success) {
      // Show success message with reload option since VS Code may not immediately refresh tasks
      const reload = vscode.l10n.t("Reload Window");
      vscode.window
        .showInformationMessage(
          vscode.l10n.t(
            "message.taskMoved",
            task.label ?? "(unknown)",
            targetGroup ?? "None",
          ),
          reload,
        )
        .then((selection) => {
          if (selection === reload) {
            vscode.commands.executeCommand("workbench.action.reloadWindow");
          }
        });
    }
    return success;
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

    // Find the source task using flexible matching
    const sourceIndex = this.findTaskIndex(content.tasks, taskLabel);
    if (sourceIndex === -1) {
      showWarning(vscode.l10n.t("message.taskNotFound", taskLabel));
      return false;
    }

    // Find the target task (the one we want to insert after) using flexible matching
    const afterIndex = this.findTaskIndex(content.tasks, afterTaskLabel);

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

    // If target task not found in tasks.json (e.g., auto-detected from package.json),
    // just append to the end (group was already updated above)
    if (afterIndex === -1) {
      content.tasks.push(task);
    } else {
      // Recalculate afterIndex since we removed the source task
      const newAfterIndex = this.findTaskIndex(content.tasks, afterTaskLabel);
      if (newAfterIndex === -1) {
        // afterTask was removed (shouldn't happen), insert at end
        content.tasks.push(task);
      } else {
        // Insert after the target task
        content.tasks.splice(newAfterIndex + 1, 0, task);
      }
    }

    return this.writeTasksJson(workspaceFolder, content);
  }

  async moveTaskBefore(
    workspaceFolder: vscode.WorkspaceFolder,
    taskLabel: string,
    beforeTaskLabel: string,
    targetGroup: string | undefined,
  ): Promise<boolean> {
    const content = await this.readTasksJson(workspaceFolder);
    if (!content?.tasks) {
      return false;
    }

    // Find the source task using flexible matching
    const sourceIndex = this.findTaskIndex(content.tasks, taskLabel);
    if (sourceIndex === -1) {
      showWarning(vscode.l10n.t("message.taskNotFound", taskLabel));
      return false;
    }

    // Find the target task (the one we want to insert before) using flexible matching
    const beforeIndex = this.findTaskIndex(content.tasks, beforeTaskLabel);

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

    // If target task not found in tasks.json (e.g., auto-detected from package.json),
    // just append to the end (group was already updated above)
    if (beforeIndex === -1) {
      content.tasks.push(task);
    } else {
      // Recalculate beforeIndex since we removed the source task
      const newBeforeIndex = this.findTaskIndex(content.tasks, beforeTaskLabel);
      if (newBeforeIndex === -1) {
        // beforeTask was removed (shouldn't happen), insert at end
        content.tasks.push(task);
      } else {
        // Insert before the target task
        content.tasks.splice(newBeforeIndex, 0, task);
      }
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
    return content.tasks
      .map((t) => t.label ?? t.script)
      .filter((label): label is string => label !== undefined);
  }

  /**
   * Find a task index by label with flexible matching
   * Tries multiple matching strategies to handle VS Code's task naming conventions
   */
  private findTaskIndex(
    tasks: TaskJsonDefinition[],
    searchLabel: string,
  ): number {
    // Try exact match first
    let index = tasks.findIndex((t) => t.label === searchLabel);
    if (index !== -1) {
      return index;
    }

    // Extract the base name by removing common prefixes like "debug: ", "npm: ", "tasks: ", etc.
    const prefixPattern =
      /^(?:debug|npm|tasks|shell|process|grunt|gulp|jake|$msCompile|func|composite): (.+)$/;
    const searchMatch = prefixPattern.exec(searchLabel);
    const searchBaseName = searchMatch ? searchMatch[1] : searchLabel;

    // Try matching with base name (search label without prefix)
    if (searchBaseName !== searchLabel) {
      index = tasks.findIndex((t) => t.label === searchBaseName);
      if (index !== -1) {
        return index;
      }
    }

    // Try matching where tasks.json label matches the base name from search
    // e.g., search "debug: Hello World" matches tasks.json "Hello World"
    for (let i = 0; i < tasks.length; i++) {
      const taskLabel = tasks[i]?.label;
      if (!taskLabel) {
        continue;
      }

      // Check if task label matches the base name
      if (taskLabel === searchBaseName) {
        return i;
      }

      // Check if search label matches the task's base name (reverse direction)
      const taskMatch = prefixPattern.exec(taskLabel);
      const taskBaseName = taskMatch ? taskMatch[1] : taskLabel;
      if (taskBaseName === searchLabel || taskBaseName === searchBaseName) {
        return i;
      }
    }

    // Try matching where the label ends with the search term (for prefixed labels)
    // e.g., "npm: build:prod" matches "build:prod"
    index = tasks.findIndex((t) => t.label?.endsWith(`: ${searchLabel}`));
    if (index !== -1) {
      return index;
    }

    // Try matching where the search term ends with the label
    // e.g., "npm: watch:esbuild" matches search "watch:esbuild"
    index = tasks.findIndex(
      (t) => t.label !== undefined && searchLabel.endsWith(`: ${t.label}`),
    );
    if (index !== -1) {
      return index;
    }

    // For npm tasks without label, try matching by script name
    // e.g., "npm: watch-tests" should match a task with script: "watch-tests"
    if (searchLabel.startsWith("npm: ")) {
      const scriptName = searchLabel.substring(5); // Remove "npm: " prefix
      index = tasks.findIndex(
        (t) => t.type === "npm" && t.script === scriptName,
      );
      if (index !== -1) {
        return index;
      }
    }

    return -1;
  }

  /**
   * Get a map of task labels to their group names from tasks.json
   * This allows overriding the group information from fetchTasks()
   * Registers both the full label and the base name (without prefix) for matching
   */
  async getTaskGroupMap(
    workspaceFolder: vscode.WorkspaceFolder,
  ): Promise<Map<string, string | undefined>> {
    const groupMap = new Map<string, string | undefined>();
    const content = await this.readTasksJson(workspaceFolder);
    if (!content?.tasks) {
      return groupMap;
    }

    // Pattern to extract base name from prefixed labels
    const prefixPattern =
      /^(?:debug|npm|tasks|shell|process|grunt|gulp|jake|\$msCompile|func|composite|test|lint): (.+)$/;

    for (const task of content.tasks) {
      const label = task.label;
      if (!label) {
        continue;
      }

      // Extract group name
      let groupName: string | undefined;
      if (task.group === undefined) {
        groupName = undefined;
      } else if (typeof task.group === "string") {
        groupName = task.group;
      } else if (typeof task.group === "object" && task.group.kind) {
        groupName = task.group.kind;
      }

      // Register with full label
      groupMap.set(label, groupName);

      // Also register with base name (without prefix) for matching VS Code task.name
      const match = prefixPattern.exec(label);
      if (match?.[1]) {
        groupMap.set(match[1], groupName);
      }
    }

    return groupMap;
  }

  dispose(): void {
    // No resources to dispose
  }
}
