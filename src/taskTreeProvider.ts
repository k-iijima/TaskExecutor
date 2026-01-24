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
import type {
  ITaskHistoryService,
  TaskIdentifier,
} from "./services/TaskHistoryService.js";
import { matchesTaskIdentifier } from "./services/TaskHistoryService.js";
import type { IGroupOrderService } from "./services/GroupOrderService.js";

/**
 * MIME type for tree view drag and drop
 */
const TREE_MIME_TYPE = "application/vnd.code.tree.taskexecutorview";

/**
 * Special group names for favorites and recent tasks
 */
export const SPECIAL_GROUPS = {
  FAVORITES: "★ Favorites",
  RECENT: "⏱ Recent",
} as const;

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
    public readonly isFavorite?: boolean,
  ) {
    super(label, collapsibleState);

    if (task) {
      // Task item configuration
      this.contextValue = isFavorite
        ? CONTEXT_VALUES.FAVORITE_TASK
        : CONTEXT_VALUES.TASK;
      this.tooltip = this.getTaskTooltip(task);
      this.iconPath = new vscode.ThemeIcon(
        isFavorite ? "star-full" : "symbol-event",
      );
      this.command = {
        command: COMMANDS.OPEN_DEFINITION,
        title: vscode.l10n.t("command.openTaskDefinition.title"),
        arguments: [task],
      };
    } else if (groupName) {
      // Group item configuration
      if (groupName === SPECIAL_GROUPS.FAVORITES) {
        this.contextValue = CONTEXT_VALUES.FAVORITES_GROUP;
        this.iconPath = new vscode.ThemeIcon("star-full");
      } else if (groupName === SPECIAL_GROUPS.RECENT) {
        this.contextValue = CONTEXT_VALUES.RECENT_GROUP;
        this.iconPath = new vscode.ThemeIcon("history");
      } else {
        this.contextValue = CONTEXT_VALUES.TASK_GROUP;
        this.iconPath = new vscode.ThemeIcon("folder");
      }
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
    vscode.TreeDragAndDropController<TaskTreeItem>,
    ITaskTreeProvider,
    vscode.Disposable
{
  private readonly _onDidChangeTreeData = new vscode.EventEmitter<
    TaskTreeItem | undefined | null | void
  >();
  readonly onDidChangeTreeData: vscode.Event<
    TaskTreeItem | undefined | null | void
  > = this._onDidChangeTreeData.event;

  // Drag and drop configuration
  readonly dropMimeTypes: readonly string[] = [TREE_MIME_TYPE];
  readonly dragMimeTypes: readonly string[] = [TREE_MIME_TYPE];

  private groupedView: boolean;
  private readonly taskCache: ITaskCache;
  private readonly taskGrouper: ITaskGrouper;
  private readonly viewCache: IViewCache;
  private historyService: ITaskHistoryService | null = null;
  private groupOrderService: IGroupOrderService | null = null;
  private readonly disposables: vscode.Disposable[] = [];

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
   * Set the history service for favorites and recent tasks
   */
  setHistoryService(service: ITaskHistoryService): void {
    this.historyService = service;

    // Listen for changes
    this.disposables.push(
      service.onDidChangeFavorites(() => {
        this.viewCache.invalidate();
        this._onDidChangeTreeData.fire();
      }),
    );
    this.disposables.push(
      service.onDidChangeRecent(() => {
        this.viewCache.invalidate();
        this._onDidChangeTreeData.fire();
      }),
    );
  }

  /**
   * Set the group order service for drag and drop reordering
   */
  setGroupOrderService(service: IGroupOrderService): void {
    this.groupOrderService = service;

    // Listen for order changes
    this.disposables.push(
      service.onDidChangeOrder(() => {
        this.viewCache.invalidate();
        this._onDidChangeTreeData.fire();
      }),
    );
  }

  /**
   * Handle drag start - add dragged items to data transfer
   */
  handleDrag(
    source: readonly TaskTreeItem[],
    dataTransfer: vscode.DataTransfer,
    _token: vscode.CancellationToken,
  ): void {
    // Only allow dragging group items (not tasks or special groups)
    const groupItems = source.filter(
      (item): item is TaskTreeItem & { groupName: string } =>
        item.groupName !== undefined &&
        item.groupName !== SPECIAL_GROUPS.FAVORITES &&
        item.groupName !== SPECIAL_GROUPS.RECENT &&
        item.task === undefined,
    );

    if (groupItems.length > 0) {
      const groupNames = groupItems.map((item) => item.groupName);
      dataTransfer.set(
        TREE_MIME_TYPE,
        new vscode.DataTransferItem(JSON.stringify(groupNames)),
      );
    }
  }

  /**
   * Handle drop - reorder groups
   */
  async handleDrop(
    target: TaskTreeItem | undefined,
    dataTransfer: vscode.DataTransfer,
    _token: vscode.CancellationToken,
  ): Promise<void> {
    if (!this.groupOrderService) {
      return;
    }

    const transferItem = dataTransfer.get(TREE_MIME_TYPE);
    if (!transferItem) {
      return;
    }

    let draggedGroupNames: string[];
    try {
      draggedGroupNames = JSON.parse(await transferItem.asString()) as string[];
    } catch {
      return;
    }

    if (draggedGroupNames.length === 0) {
      return;
    }

    const draggedGroupName = draggedGroupNames[0];
    if (draggedGroupName === undefined) {
      return;
    }

    // Can't drop on special groups
    if (
      target?.groupName === SPECIAL_GROUPS.FAVORITES ||
      target?.groupName === SPECIAL_GROUPS.RECENT
    ) {
      return;
    }

    // Determine target index
    const currentOrder = this.groupOrderService.getOrder();
    let targetIndex: number;

    if (target === undefined) {
      // Dropped at root - move to end
      targetIndex = currentOrder.length - 1;
    } else if (target.groupName !== undefined && target.task === undefined) {
      // Dropped on a group - extract the base group name (remove count)
      const targetGroupName = target.groupName;
      const baseGroupName = this.extractGroupName(targetGroupName);
      targetIndex = currentOrder.indexOf(baseGroupName);
      if (targetIndex === -1) {
        targetIndex = currentOrder.length - 1;
      }
    } else {
      return;
    }

    // Move the group
    const baseSourceName = this.extractGroupName(draggedGroupName);
    await this.groupOrderService.moveGroup(baseSourceName, targetIndex);
  }

  /**
   * Extract the base group name from a label that may include count
   * e.g., "Build (3)" -> "Build"
   */
  private extractGroupName(label: string): string {
    const match = /^(.+?)\s*\(\d+\)$/.exec(label);
    if (match?.[1] === undefined) {
      return label;
    }
    return match[1];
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
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }

  // Private methods

  /**
   * Factory function to create a flat TaskTreeItem from a task
   */
  private readonly createFlatItem = (task: vscode.Task): TaskTreeItem =>
    new TaskTreeItem(
      task.name,
      vscode.TreeItemCollapsibleState.None,
      task,
      undefined,
      this.historyService?.isFavorite(task),
    );

  /**
   * Factory function to create a favorite TaskTreeItem
   */
  private readonly createFavoriteItem = (task: vscode.Task): TaskTreeItem =>
    new TaskTreeItem(
      task.name,
      vscode.TreeItemCollapsibleState.None,
      task,
      undefined,
      true,
    );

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
    const items: TaskTreeItem[] = [];

    // Add favorites group if there are any
    if (this.historyService) {
      const favorites = this.historyService.getFavorites();
      const favoriteTasks = this.matchTasksToIdentifiers(tasks, favorites);
      if (favoriteTasks.length > 0) {
        items.push(
          new TaskTreeItem(
            `${SPECIAL_GROUPS.FAVORITES} (${favoriteTasks.length})`,
            vscode.TreeItemCollapsibleState.Expanded,
            undefined,
            SPECIAL_GROUPS.FAVORITES,
          ),
        );
      }

      // Add recent group if there are any
      const recent = this.historyService.getRecentTasks();
      const recentTasks = this.matchTasksToIdentifiers(tasks, recent);
      if (recentTasks.length > 0) {
        items.push(
          new TaskTreeItem(
            `${SPECIAL_GROUPS.RECENT} (${recentTasks.length})`,
            vscode.TreeItemCollapsibleState.Collapsed,
            undefined,
            SPECIAL_GROUPS.RECENT,
          ),
        );
      }
    }

    // Add regular groups
    const groupedResult = this.viewCache.getGroupedResult(
      tasks,
      this.taskGrouper,
    );

    const { groups } = groupedResult;

    // Use custom order if available, otherwise use default sorted order
    const groupNames = this.groupOrderService
      ? this.getOrderedGroupNames(groups, this.groupOrderService.getOrder())
      : groupedResult.sortedGroupNames;

    for (const groupName of groupNames) {
      const tasksInGroup = groups.get(groupName) ?? [];
      items.push(
        new TaskTreeItem(
          `${groupName} (${tasksInGroup.length})`,
          vscode.TreeItemCollapsibleState.Expanded,
          undefined,
          groupName,
        ),
      );
    }

    return items;
  }

  /**
   * Get group names ordered by custom order, including only groups that have tasks
   */
  private getOrderedGroupNames(
    groups: Map<string, vscode.Task[]>,
    customOrder: string[],
  ): string[] {
    const existingGroups = new Set(groups.keys());
    const orderedNames: string[] = [];

    // Add groups in custom order
    for (const name of customOrder) {
      if (existingGroups.has(name)) {
        orderedNames.push(name);
        existingGroups.delete(name);
      }
    }

    // Add any remaining groups (new groups not in custom order)
    for (const name of existingGroups) {
      orderedNames.push(name);
    }

    return orderedNames;
  }

  private getTasksInGroup(groupName: string): TaskTreeItem[] {
    const cachedTasks = this.taskCache.getCachedTasks();
    if (cachedTasks === null) {
      return [];
    }

    // Handle special groups
    if (groupName === SPECIAL_GROUPS.FAVORITES && this.historyService) {
      const favorites = this.historyService.getFavorites();
      const favoriteTasks = this.matchTasksToIdentifiers(
        cachedTasks,
        favorites,
      );
      return favoriteTasks.map(this.createFavoriteItem);
    }

    if (groupName === SPECIAL_GROUPS.RECENT && this.historyService) {
      const recent = this.historyService.getRecentTasks();
      const recentTasks = this.matchTasksToIdentifiers(cachedTasks, recent);
      // Keep in order (most recent first)
      return recentTasks.map(this.createFlatItem);
    }

    // Handle regular groups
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

  /**
   * Match tasks to stored identifiers, maintaining identifier order
   */
  private matchTasksToIdentifiers(
    tasks: vscode.Task[],
    identifiers: TaskIdentifier[],
  ): vscode.Task[] {
    const result: vscode.Task[] = [];

    for (const identifier of identifiers) {
      const task = tasks.find((t) => matchesTaskIdentifier(t, identifier));
      if (task) {
        result.push(task);
      }
    }

    return result;
  }
}
