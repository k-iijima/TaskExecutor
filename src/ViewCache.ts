import type * as vscode from "vscode";
import type { TaskTreeItem } from "./taskTreeProvider.js";
import type { GroupedTasks, ITaskGrouper } from "./TaskGrouper.js";

/**
 * Interface for view cache operations
 * Manages caching of sorted and grouped task items for display
 */
export interface IViewCache {
  /**
   * Get or create sorted flat task items
   * @param tasks - Source tasks to sort
   * @param createItem - Factory function to create TaskTreeItem
   * @returns Cached or newly created sorted items
   */
  getSortedTasks(
    tasks: vscode.Task[],
    createItem: (task: vscode.Task) => TaskTreeItem,
  ): TaskTreeItem[];

  /**
   * Get or create sorted group items
   * @param groupName - Name of the group
   * @param groupedResult - Grouped tasks result
   * @param createItem - Factory function to create TaskTreeItem
   * @param taskOrder - Optional task order from tasks.json
   * @returns Cached or newly created sorted items for the group
   */
  getSortedGroupTasks(
    groupName: string,
    groupedResult: GroupedTasks,
    createItem: (task: vscode.Task) => TaskTreeItem,
    taskOrder?: string[],
  ): TaskTreeItem[];

  /**
   * Get or create grouped result
   * @param tasks - Source tasks to group
   * @param grouper - Task grouper instance
   * @returns Cached or newly created grouped result
   */
  getGroupedResult(tasks: vscode.Task[], grouper: ITaskGrouper): GroupedTasks;

  /**
   * Clear all cached data
   * Should be called when view mode changes or tasks are refreshed
   */
  invalidate(): void;

  /**
   * Check if any cache is populated
   */
  hasCache(): boolean;
}

/**
 * Manages view-specific caching for TaskTreeProvider
 *
 * Cache lifecycle:
 * - Caches are populated lazily on first access
 * - All caches are invalidated together when:
 *   - View mode changes (grouped <-> flat)
 *   - Task list is refreshed
 *   - Extension configuration changes
 *
 * This separation from TaskTreeProvider improves:
 * - Single Responsibility: TaskTreeProvider focuses on tree data provision
 * - Testability: Cache logic can be tested independently
 * - Maintainability: Clear cache lifecycle management
 */
export class ViewCache implements IViewCache {
  private cachedSortedTasks: TaskTreeItem[] | null = null;
  private cachedSortedGroupTasks: Map<string, TaskTreeItem[]> | null = null;
  private cachedGroupedResult: GroupedTasks | null = null;

  getSortedTasks(
    tasks: vscode.Task[],
    createItem: (task: vscode.Task) => TaskTreeItem,
  ): TaskTreeItem[] {
    if (this.cachedSortedTasks !== null) {
      return this.cachedSortedTasks;
    }

    this.cachedSortedTasks = [...tasks]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(createItem);

    return this.cachedSortedTasks;
  }

  getSortedGroupTasks(
    groupName: string,
    groupedResult: GroupedTasks,
    createItem: (task: vscode.Task) => TaskTreeItem,
    taskOrder?: string[],
  ): TaskTreeItem[] {
    this.cachedSortedGroupTasks ??= new Map();

    const cached = this.cachedSortedGroupTasks.get(groupName);
    if (cached !== undefined) {
      return cached;
    }

    const tasksInGroup = groupedResult.groups.get(groupName);
    if (tasksInGroup === undefined) {
      return [];
    }

    // Sort by tasks.json order if provided, otherwise sort alphabetically
    let sortedTasks: vscode.Task[];
    if (taskOrder && taskOrder.length > 0) {
      sortedTasks = [...tasksInGroup].sort((a, b) => {
        const indexA = taskOrder.indexOf(a.name);
        const indexB = taskOrder.indexOf(b.name);
        // Tasks not in taskOrder go to the end, sorted alphabetically
        if (indexA === -1 && indexB === -1) {
          return a.name.localeCompare(b.name);
        }
        if (indexA === -1) {
          return 1;
        }
        if (indexB === -1) {
          return -1;
        }
        return indexA - indexB;
      });
    } else {
      // No custom order, sort alphabetically
      sortedTasks = [...tasksInGroup].sort((a, b) =>
        a.name.localeCompare(b.name),
      );
    }

    const items = sortedTasks.map(createItem);

    this.cachedSortedGroupTasks.set(groupName, items);
    return items;
  }

  getGroupedResult(tasks: vscode.Task[], grouper: ITaskGrouper): GroupedTasks {
    this.cachedGroupedResult ??= grouper.groupTasks(tasks);
    return this.cachedGroupedResult;
  }

  invalidate(): void {
    this.cachedSortedTasks = null;
    this.cachedSortedGroupTasks = null;
    this.cachedGroupedResult = null;
  }

  hasCache(): boolean {
    return (
      this.cachedSortedTasks !== null ||
      this.cachedSortedGroupTasks !== null ||
      this.cachedGroupedResult !== null
    );
  }
}
