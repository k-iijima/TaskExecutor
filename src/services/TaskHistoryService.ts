import * as vscode from "vscode";
import type { IDisposable } from "../types.js";

/**
 * Storage keys for task history
 */
const STORAGE_KEYS = {
  FAVORITES: "taskexecutor.favorites",
  RECENT: "taskexecutor.recent",
} as const;

/**
 * Maximum number of recent tasks to store
 */
const MAX_RECENT_TASKS = 10;

/**
 * Task identifier for storage (unique across workspaces)
 */
export interface TaskIdentifier {
  name: string;
  source: string;
  workspaceFolder?: string;
}

/**
 * Create a unique key from task identifier
 */
function createTaskKey(identifier: TaskIdentifier): string {
  const parts = [identifier.source, identifier.name];
  if (identifier.workspaceFolder) {
    parts.push(identifier.workspaceFolder);
  }
  return parts.join("::");
}

/**
 * Create identifier from VS Code Task
 */
function createIdentifierFromTask(task: vscode.Task): TaskIdentifier {
  const scope = task.scope;

  if (
    scope !== undefined &&
    scope !== vscode.TaskScope.Global &&
    scope !== vscode.TaskScope.Workspace
  ) {
    return {
      name: task.name,
      source: task.source,
      workspaceFolder: (scope as vscode.WorkspaceFolder).uri.toString(),
    };
  }

  return {
    name: task.name,
    source: task.source,
  };
}

/**
 * Interface for task history operations
 */
export interface ITaskHistoryService extends IDisposable {
  /**
   * Check if a task is a favorite
   */
  isFavorite(task: vscode.Task): boolean;

  /**
   * Toggle favorite status for a task
   */
  toggleFavorite(task: vscode.Task): Promise<void>;

  /**
   * Get all favorite task identifiers
   */
  getFavorites(): TaskIdentifier[];

  /**
   * Record a task as recently used
   */
  recordRecentTask(task: vscode.Task): Promise<void>;

  /**
   * Get recent task identifiers (most recent first)
   */
  getRecentTasks(): TaskIdentifier[];

  /**
   * Clear all recent tasks
   */
  clearRecentTasks(): Promise<void>;

  /**
   * Event fired when favorites change
   */
  readonly onDidChangeFavorites: vscode.Event<void>;

  /**
   * Event fired when recent tasks change
   */
  readonly onDidChangeRecent: vscode.Event<void>;
}

/**
 * Service for managing task favorites and recent history
 * Uses workspace state for persistence
 */
export class TaskHistoryService implements ITaskHistoryService {
  private readonly context: vscode.ExtensionContext;
  private favoriteKeys: Set<string>;
  private recentKeys: string[];

  private readonly _onDidChangeFavorites = new vscode.EventEmitter<void>();
  readonly onDidChangeFavorites = this._onDidChangeFavorites.event;

  private readonly _onDidChangeRecent = new vscode.EventEmitter<void>();
  readonly onDidChangeRecent = this._onDidChangeRecent.event;

  constructor(context: vscode.ExtensionContext) {
    this.context = context;

    // Load favorites from storage
    const storedFavorites =
      context.workspaceState.get<TaskIdentifier[]>(STORAGE_KEYS.FAVORITES) ??
      [];
    this.favoriteKeys = new Set(storedFavorites.map(createTaskKey));

    // Load recent tasks from storage
    const storedRecent =
      context.workspaceState.get<TaskIdentifier[]>(STORAGE_KEYS.RECENT) ?? [];
    this.recentKeys = storedRecent.map(createTaskKey);
  }

  isFavorite(task: vscode.Task): boolean {
    const key = createTaskKey(createIdentifierFromTask(task));
    return this.favoriteKeys.has(key);
  }

  async toggleFavorite(task: vscode.Task): Promise<void> {
    const identifier = createIdentifierFromTask(task);
    const key = createTaskKey(identifier);

    if (this.favoriteKeys.has(key)) {
      this.favoriteKeys.delete(key);
    } else {
      this.favoriteKeys.add(key);
    }

    await this.saveFavorites();
    this._onDidChangeFavorites.fire();
  }

  getFavorites(): TaskIdentifier[] {
    const storedFavorites =
      this.context.workspaceState.get<TaskIdentifier[]>(
        STORAGE_KEYS.FAVORITES,
      ) ?? [];
    return storedFavorites;
  }

  async recordRecentTask(task: vscode.Task): Promise<void> {
    const identifier = createIdentifierFromTask(task);
    const key = createTaskKey(identifier);

    // Remove if already exists (will be re-added at front)
    const existingIndex = this.recentKeys.indexOf(key);
    if (existingIndex !== -1) {
      this.recentKeys.splice(existingIndex, 1);
    }

    // Add to front
    this.recentKeys.unshift(key);

    // Trim to max size
    if (this.recentKeys.length > MAX_RECENT_TASKS) {
      this.recentKeys = this.recentKeys.slice(0, MAX_RECENT_TASKS);
    }

    await this.saveRecent();
    this._onDidChangeRecent.fire();
  }

  getRecentTasks(): TaskIdentifier[] {
    const storedRecent =
      this.context.workspaceState.get<TaskIdentifier[]>(STORAGE_KEYS.RECENT) ??
      [];
    return storedRecent;
  }

  async clearRecentTasks(): Promise<void> {
    this.recentKeys = [];
    await this.saveRecent();
    this._onDidChangeRecent.fire();
  }

  dispose(): void {
    this._onDidChangeFavorites.dispose();
    this._onDidChangeRecent.dispose();
  }

  private async saveFavorites(): Promise<void> {
    // Reconstruct identifiers from stored data
    const current =
      this.context.workspaceState.get<TaskIdentifier[]>(
        STORAGE_KEYS.FAVORITES,
      ) ?? [];

    // Filter to only keep those still in favoriteKeys
    const updated = current.filter((id) =>
      this.favoriteKeys.has(createTaskKey(id)),
    );

    // Add any new favorites that aren't in storage yet
    const existingKeys = new Set(updated.map(createTaskKey));
    for (const key of this.favoriteKeys) {
      if (!existingKeys.has(key)) {
        // Parse key back to identifier
        const parts = key.split("::");
        const identifier: TaskIdentifier = parts[2]
          ? {
              source: parts[0] ?? "",
              name: parts[1] ?? "",
              workspaceFolder: parts[2],
            }
          : {
              source: parts[0] ?? "",
              name: parts[1] ?? "",
            };
        updated.push(identifier);
      }
    }

    await this.context.workspaceState.update(STORAGE_KEYS.FAVORITES, updated);
  }

  private async saveRecent(): Promise<void> {
    // Reconstruct identifiers from keys
    const identifiers: TaskIdentifier[] = this.recentKeys.map((key) => {
      const parts = key.split("::");
      if (parts[2]) {
        return {
          source: parts[0] ?? "",
          name: parts[1] ?? "",
          workspaceFolder: parts[2],
        };
      }
      return {
        source: parts[0] ?? "",
        name: parts[1] ?? "",
      };
    });

    await this.context.workspaceState.update(STORAGE_KEYS.RECENT, identifiers);
  }
}

/**
 * Match a task against a stored identifier
 */
export function matchesTaskIdentifier(
  task: vscode.Task,
  identifier: TaskIdentifier,
): boolean {
  const taskId = createIdentifierFromTask(task);
  return createTaskKey(taskId) === createTaskKey(identifier);
}
