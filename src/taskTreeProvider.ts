import * as vscode from "vscode";
import {
  COMMANDS,
  CONTEXT_VALUES,
  getTaskGroupDisplayName,
} from "./constants.js";
import { TASK_TREE_ITEM_BRAND } from "./types.js";
import type { ITaskTreeProvider, ITaskFetcher } from "./types.js";
import { TaskCache, defaultTaskFetcher, type ITaskCache } from "./TaskCache.js";
import { TaskGrouper, type ITaskGrouper } from "./TaskGrouper.js";
import { ViewCache, type IViewCache } from "./ViewCache.js";

/**
 * Represents a tree item for tasks
 */
export class TaskTreeItem extends vscode.TreeItem {
  /**
   * Brand symbol for type identification across extension contexts
   */
  readonly [TASK_TREE_ITEM_BRAND] = true;

  constructor(
    public override readonly label: string,
    public override readonly collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly task?: vscode.Task,
    public readonly groupName?: string,
  ) {
    super(label, collapsibleState);

    if (task) {
      // Task item configuration
      this.contextValue = CONTEXT_VALUES.TASK;
      this.tooltip = this.getTaskTooltip(task);
      this.iconPath = new vscode.ThemeIcon("symbol-event");
      this.command = {
        command: COMMANDS.OPEN_DEFINITION,
        title: vscode.l10n.t("command.openTaskDefinition.title"),
        arguments: [task],
      };
    } else if (groupName) {
      // Group item configuration
      this.contextValue = CONTEXT_VALUES.TASK_GROUP;
      this.iconPath = new vscode.ThemeIcon("folder");
    }
  }

  private getTaskTooltip(task: vscode.Task): string {
    const parts: string[] = [];
    parts.push(`${vscode.l10n.t("tooltip.name")}: ${task.name}`);
    parts.push(`${vscode.l10n.t("tooltip.source")}: ${task.source}`);
    if (task.definition.type) {
      parts.push(`${vscode.l10n.t("tooltip.type")}: ${task.definition.type}`);
    }
    if (task.group) {
      parts.push(
        `${vscode.l10n.t("tooltip.group")}: ${getTaskGroupDisplayName(task.group)}`,
      );
    }
    return parts.join("\n");
  }
}

/**
 * Tree data provider for tasks
 * Provides hierarchical task data for VS Code's TreeView
 */
export class TaskTreeProvider
  implements
    vscode.TreeDataProvider<TaskTreeItem>,
    ITaskTreeProvider,
    vscode.Disposable
{
  private readonly _onDidChangeTreeData = new vscode.EventEmitter<
    TaskTreeItem | undefined | null | void
  >();
  readonly onDidChangeTreeData: vscode.Event<
    TaskTreeItem | undefined | null | void
  > = this._onDidChangeTreeData.event;

  private groupedView: boolean;
  private readonly taskCache: ITaskCache;
  private readonly taskGrouper: ITaskGrouper;
  private readonly viewCache: IViewCache;

  /**
   * Create a new TaskTreeProvider
   * @param defaultGroupedView - Initial view mode (true for grouped, false for flat)
   * @param taskFetcher - Optional task fetcher for dependency injection (useful for testing)
   * @param viewCache - Optional view cache for dependency injection (useful for testing)
   */
  constructor(
    defaultGroupedView: boolean = true,
    taskFetcher: ITaskFetcher = defaultTaskFetcher,
    viewCache: IViewCache = new ViewCache(),
  ) {
    this.groupedView = defaultGroupedView;
    this.taskCache = new TaskCache(taskFetcher);
    this.taskGrouper = new TaskGrouper();
    this.viewCache = viewCache;
  }

  /**
   * Refresh the tree view by clearing cache and firing change event
   */
  refresh(): void {
    this.taskCache.invalidate();
    this.viewCache.invalidate();
    this._onDidChangeTreeData.fire();
  }

  /**
   * Toggle between grouped and flat view
   */
  toggleGroupedView(): void {
    this.groupedView = !this.groupedView;
    this.viewCache.invalidate();
    this._onDidChangeTreeData.fire();
  }

  /**
   * Check if currently in grouped view mode
   */
  isGroupedView(): boolean {
    return this.groupedView;
  }

  /**
   * Get cached tasks or fetch if not cached
   */
  async getTasks(): Promise<vscode.Task[]> {
    return this.taskCache.getTasks();
  }

  /**
   * Get the tree item representation of an element
   */
  getTreeItem(element: TaskTreeItem): vscode.TreeItem {
    return element;
  }

  /**
   * Get children of an element or root items
   */
  async getChildren(element?: TaskTreeItem): Promise<TaskTreeItem[]> {
    if (element === undefined) {
      return this.getRootItems();
    } else if (element.groupName !== undefined) {
      return this.getTasksInGroup(element.groupName);
    }
    return [];
  }

  /**
   * Dispose of the tree provider resources
   */
  dispose(): void {
    this._onDidChangeTreeData.dispose();
  }

  // Private methods

  /**
   * Factory function to create a flat TaskTreeItem from a task
   */
  private readonly createFlatItem = (task: vscode.Task): TaskTreeItem =>
    new TaskTreeItem(task.name, vscode.TreeItemCollapsibleState.None, task);

  private async getRootItems(): Promise<TaskTreeItem[]> {
    const tasks = await this.getTasks();

    if (tasks.length === 0) {
      return [];
    }

    if (this.groupedView) {
      return this.getGroupedItems(tasks);
    } else {
      return this.viewCache.getSortedTasks(tasks, this.createFlatItem);
    }
  }

  private getGroupedItems(tasks: vscode.Task[]): TaskTreeItem[] {
    const groupedResult = this.viewCache.getGroupedResult(
      tasks,
      this.taskGrouper,
    );

    const { groups, sortedGroupNames } = groupedResult;

    return sortedGroupNames.map((groupName) => {
      const tasksInGroup = groups.get(groupName) ?? [];
      return new TaskTreeItem(
        `${groupName} (${tasksInGroup.length})`,
        vscode.TreeItemCollapsibleState.Expanded,
        undefined,
        groupName,
      );
    });
  }

  private getTasksInGroup(groupName: string): TaskTreeItem[] {
    // Ensure grouped result is available
    const cachedTasks = this.taskCache.getCachedTasks();
    if (cachedTasks === null) {
      return [];
    }

    const groupedResult = this.viewCache.getGroupedResult(
      cachedTasks,
      this.taskGrouper,
    );

    return this.viewCache.getSortedGroupTasks(
      groupName,
      groupedResult,
      this.createFlatItem,
    );
  }
}
