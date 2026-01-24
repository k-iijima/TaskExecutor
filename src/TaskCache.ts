import type * as vscode from "vscode";
import type { ITaskFetcher } from "./types.js";
import { TASK_FETCH } from "./constants.js";
import { isCancellationError } from "./utils.js";

/**
 * Interface for task cache operations
 */
export interface ITaskCache {
  /**
   * Get cached tasks or fetch if not cached
   * @returns Promise resolving to array of tasks
   */
  getTasks(): Promise<vscode.Task[]>;

  /**
   * Clear all cached data
   */
  invalidate(): void;

  /**
   * Check if cache has valid data
   */
  hasValidCache(): boolean;

  /**
   * Get currently cached tasks (synchronous, may return null)
   */
  getCachedTasks(): vscode.Task[] | null;
}

/**
 * Default task fetcher using VS Code API
 */
export const defaultTaskFetcher: ITaskFetcher = {
  fetchTasks: async () => {
    const vscode = await import("vscode");
    return vscode.tasks.fetchTasks();
  },
};

/**
 * Manages task caching with version tracking and retry logic
 * Prevents duplicate fetches and handles race conditions
 */
export class TaskCache implements ITaskCache {
  private cachedTasks: vscode.Task[] | null = null;
  private fetchPromise: Promise<vscode.Task[]> | null = null;
  private fetchVersion: number = 0;
  private readonly taskFetcher: ITaskFetcher;

  constructor(taskFetcher: ITaskFetcher = defaultTaskFetcher) {
    this.taskFetcher = taskFetcher;
  }

  /**
   * Get cached tasks or fetch if not cached
   * Uses version tracking to prevent stale data from overwriting fresh cache
   * Thread-safe: reuses in-flight fetch promise to prevent duplicate requests
   */
  async getTasks(): Promise<vscode.Task[]> {
    return this.fetchTasksWithRetry(0);
  }

  /**
   * Clear all cached data and increment version
   */
  invalidate(): void {
    this.fetchVersion++;
    this.cachedTasks = null;
    this.fetchPromise = null;
  }

  /**
   * Check if cache has valid data
   */
  hasValidCache(): boolean {
    return this.cachedTasks !== null;
  }

  /**
   * Get currently cached tasks (synchronous)
   */
  getCachedTasks(): vscode.Task[] | null {
    return this.cachedTasks;
  }

  /**
   * Internal method to fetch tasks with retry logic
   */
  private async fetchTasksWithRetry(
    retryCount: number,
  ): Promise<vscode.Task[]> {
    // Return cached tasks if available
    if (this.cachedTasks !== null) {
      return this.cachedTasks;
    }

    // Prevent infinite retry loops
    if (retryCount >= TASK_FETCH.maxRetries) {
      return [];
    }

    // Capture current version to detect if invalidate() was called during fetch
    const versionAtStart = this.fetchVersion;

    // Reuse existing fetch promise if one is in flight
    this.fetchPromise ??= Promise.resolve().then(() =>
      this.taskFetcher.fetchTasks(),
    );

    try {
      const tasks = await this.fetchPromise;

      // Only update cache if version hasn't changed
      if (this.fetchVersion === versionAtStart) {
        this.cachedTasks = tasks;
        this.fetchPromise = null;
        return this.cachedTasks;
      }

      // Version changed - retry with incremented counter
      this.fetchPromise = null;
      return this.fetchTasksWithRetry(retryCount + 1);
    } catch (error) {
      this.fetchPromise = null;
      // Silently handle cancellation errors - these are expected when
      // the tree view is disposed or refreshed rapidly
      if (isCancellationError(error)) {
        return [];
      }
      throw error;
    }
  }
}
