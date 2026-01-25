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
import type { ITasksJsonService } from "./services/TasksJsonService.js";
import { log } from "./services/index.js";

/**
 * MIME type for tree view drag and drop
 */
const TREE_MIME_TYPE = "application/vnd.code.tree.taskexecutorview";

/**
 * Drag data structure
 */
interface DragData {
  type: "group" | "task";
  names: string[];
  sourceGroup: string | undefined;
}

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

  /**
   * Source group name for tasks (used in drag and drop)
   */
  public readonly sourceGroup: string | undefined;

  constructor(
    public override readonly label: string,
    public override readonly collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly task?: vscode.Task,
    public readonly groupName?: string,
    public readonly isFavorite?: boolean,
    sourceGroup?: string,
  ) {
    super(label, collapsibleState);
    this.sourceGroup = sourceGroup ?? undefined;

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
  private tasksJsonService: ITasksJsonService | null = null;
  private cachedTaskOrder: string[] = [];
  /** Cache for task group overrides from tasks.json */
  private taskGroupOverrides: Map<string, string | undefined> = new Map();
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
   * Set the tasks.json service for task reordering and group changes
   */
  setTasksJsonService(service: ITasksJsonService): void {
    this.tasksJsonService = service;
  }

  /**
   * Handle drag start - add dragged items to data transfer
   */
  handleDrag(
    source: readonly TaskTreeItem[],
    dataTransfer: vscode.DataTransfer,
    _token: vscode.CancellationToken,
  ): void {
    log(`[handleDrag] Called with ${source.length} items`);

    // Check for task items first (items with a task property)
    const taskItems = source.filter(
      (item): item is TaskTreeItem & { task: vscode.Task } =>
        item.task !== undefined,
    );

    if (taskItems.length > 0) {
      // Dragging task(s)
      const taskNames = taskItems.map((item) => item.task.name);
      const sourceGroup = taskItems[0]?.sourceGroup;
      log(
        `[handleDrag] Dragging tasks: ${taskNames.join(", ")} from group: ${sourceGroup}`,
      );
      const dragData: DragData = {
        type: "task",
        names: taskNames,
        sourceGroup,
      };
      dataTransfer.set(
        TREE_MIME_TYPE,
        new vscode.DataTransferItem(JSON.stringify(dragData)),
      );
      return;
    }

    // Check for group items (not tasks and not special groups)
    const groupItems = source.filter(
      (item): item is TaskTreeItem & { groupName: string } =>
        item.groupName !== undefined &&
        item.groupName !== SPECIAL_GROUPS.FAVORITES &&
        item.groupName !== SPECIAL_GROUPS.RECENT &&
        item.task === undefined,
    );

    if (groupItems.length > 0) {
      const groupNames = groupItems.map((item) => item.groupName);
      log(`[handleDrag] Dragging groups: ${groupNames.join(", ")}`);
      const dragData: DragData = {
        type: "group",
        names: groupNames,
        sourceGroup: undefined,
      };
      dataTransfer.set(
        TREE_MIME_TYPE,
        new vscode.DataTransferItem(JSON.stringify(dragData)),
      );
    } else {
      log("[handleDrag] No valid items to drag");
    }
  }

  /**
   * Handle drop - reorder groups or move tasks to different groups
   */
  async handleDrop(
    target: TaskTreeItem | undefined,
    dataTransfer: vscode.DataTransfer,
    _token: vscode.CancellationToken,
  ): Promise<void> {
    log(
      `[handleDrop] Called with target: ${target?.label}, groupName: ${target?.groupName}`,
    );

    const transferItem = dataTransfer.get(TREE_MIME_TYPE);
    if (!transferItem) {
      log("[handleDrop] No transfer item found - aborting");
      return;
    }

    let dragData: DragData;
    try {
      const rawData = await transferItem.asString();
      log(`[handleDrop] Raw data: ${rawData}`);
      dragData = JSON.parse(rawData) as DragData;
    } catch (e) {
      log(`[handleDrop] Failed to parse drag data: ${e}`);
      return;
    }

    log(
      `[handleDrop] Drag data type: ${dragData.type}, names: ${dragData.names.join(", ")}`,
    );

    if (dragData.type === "task") {
      await this.handleTaskDrop(target, dragData);
    } else {
      // type === "group"
      await this.handleGroupDrop(target, dragData);
    }
  }

  /**
   * Handle dropping a task onto a group to change its group or reorder within group
   */
  private async handleTaskDrop(
    target: TaskTreeItem | undefined,
    dragData: DragData,
  ): Promise<void> {
    if (!this.tasksJsonService) {
      return;
    }

    // Can't drop on special groups
    if (
      target?.groupName === SPECIAL_GROUPS.FAVORITES ||
      target?.groupName === SPECIAL_GROUPS.RECENT
    ) {
      return;
    }

    // Determine target group and target task for ordering
    let targetGroupName: string | undefined;
    let targetTaskName: string | undefined;
    let insertAtGroupTop = false;

    if (target === undefined) {
      // Dropped at root - no group change
      log("[handleTaskDrop] Dropped at root - aborting");
      return;
    } else if (target.groupName !== undefined && target.task === undefined) {
      // Dropped on a group - move to that group, insert at top
      targetGroupName = this.extractGroupName(target.groupName);
      insertAtGroupTop = true;
      log(
        `[handleTaskDrop] Dropped on group: ${targetGroupName} (insert at top)`,
      );
    } else if (target.task !== undefined) {
      // Dropped on a task - insert before this task (more intuitive for both directions)
      targetGroupName = target.sourceGroup;
      targetTaskName = target.task.name;
      log(
        `[handleTaskDrop] Dropped on task: ${targetTaskName} in group ${targetGroupName}`,
      );
    } else {
      log("[handleTaskDrop] Unknown target type - aborting");
      return;
    }

    // Get workspace folder
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
      log("[handleTaskDrop] No workspace folders - aborting");
      return;
    }

    // For simplicity, use the first workspace folder
    const workspaceFolder = workspaceFolders[0];
    if (!workspaceFolder) {
      log("[handleTaskDrop] No workspace folder - aborting");
      return;
    }

    // Move each task to the target group
    const taskName = dragData.names[0];
    if (!taskName) {
      log("[handleTaskDrop] No task name - aborting");
      return;
    }

    // Don't move a task onto itself
    if (taskName === targetTaskName) {
      log("[handleTaskDrop] Task dropped on itself - aborting");
      return;
    }

    log(
      `[handleTaskDrop] Moving task "${taskName}" to group "${targetGroupName}" before "${targetTaskName}"`,
    );

    try {
      if (targetTaskName) {
        // Insert before the target task (more intuitive for drag & drop)
        await this.tasksJsonService.moveTaskBefore(
          workspaceFolder,
          taskName,
          targetTaskName,
          targetGroupName,
        );
      } else if (insertAtGroupTop) {
        // Insert at the top of the group (index 0)
        await this.tasksJsonService.moveTask(
          workspaceFolder,
          taskName,
          targetGroupName,
          0,
        );
      } else {
        // Append at the end of the group
        await this.tasksJsonService.moveTask(
          workspaceFolder,
          taskName,
          targetGroupName,
          -1,
        );
      }

      // Refresh the view
      this.refresh();
    } catch (error) {
      vscode.window.showErrorMessage(
        vscode.l10n.t("message.failedToMoveTask", String(error)),
      );
    }
  }

  /**
   * Handle dropping a group to reorder groups
   */
  private async handleGroupDrop(
    target: TaskTreeItem | undefined,
    dragData: DragData,
  ): Promise<void> {
    if (!this.groupOrderService) {
      return;
    }

    if (dragData.names.length === 0) {
      return;
    }

    const draggedGroupName = dragData.names[0];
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
    this.cachedTaskOrder = [];
    this.taskGroupOverrides.clear();
    this._onDidChangeTreeData.fire();
  }

  /**
   * Update task group overrides from tasks.json
   * This allows real-time reflection of group changes without window reload
   */
  private async updateTaskGroupOverrides(): Promise<void> {
    if (!this.tasksJsonService) {
      return;
    }

    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders) {
      return;
    }

    this.taskGroupOverrides.clear();
    for (const folder of workspaceFolders) {
      const groupMap = await this.tasksJsonService.getTaskGroupMap(folder);
      for (const [label, group] of groupMap) {
        this.taskGroupOverrides.set(label, group);
      }
    }
  }

  /**
   * Get the group name for a task, using overrides from tasks.json if available
   */
  private getTaskGroupNameWithOverride(task: vscode.Task): string {
    // Check for override from tasks.json
    const override = this.taskGroupOverrides.get(task.name);
    if (override !== undefined) {
      // Convert to display name
      const displayName = override.charAt(0).toUpperCase() + override.slice(1);
      return displayName || "None";
    }

    // Check if this task has a label override (with prefix like "debug: TaskName")
    for (const [label, group] of this.taskGroupOverrides) {
      if (
        label.endsWith(`: ${task.name}`) ||
        label === `${task.source}: ${task.name}`
      ) {
        if (group === undefined) {
          return "None";
        }
        const displayName = group.charAt(0).toUpperCase() + group.slice(1);
        return displayName;
      }
    }

    // No override, check if the task has an entry in tasks.json with no group
    // (meaning it was explicitly set to None)
    const fullLabel = `${task.source}: ${task.name}`;
    if (
      this.taskGroupOverrides.has(fullLabel) &&
      this.taskGroupOverrides.get(fullLabel) === undefined
    ) {
      return "None";
    }

    // Fall back to the task grouper
    return this.taskGrouper.getTaskGroupName(task);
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
      undefined,
    );

  /**
   * Factory function to create a TaskTreeItem with source group
   */
  private readonly createItemWithSourceGroup =
    (sourceGroup: string) =>
    (task: vscode.Task): TaskTreeItem =>
      new TaskTreeItem(
        task.name,
        vscode.TreeItemCollapsibleState.None,
        task,
        undefined,
        this.historyService?.isFavorite(task),
        sourceGroup,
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
      undefined,
    );

  private async getRootItems(): Promise<TaskTreeItem[]> {
    const tasks = await this.getTasks();

    if (tasks.length === 0) {
      return [];
    }

    // Fetch task order and group overrides from tasks.json
    await this.updateTaskOrderCache();
    await this.updateTaskGroupOverrides();

    if (this.groupedView) {
      return this.getGroupedItems(tasks);
    } else {
      return this.viewCache.getSortedTasks(tasks, this.createFlatItem);
    }
  }

  /**
   * Update cached task order from tasks.json files
   */
  private async updateTaskOrderCache(): Promise<void> {
    if (this.cachedTaskOrder.length > 0) {
      return; // Already cached
    }

    if (!this.tasksJsonService) {
      return;
    }

    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders) {
      return;
    }

    const allOrders: string[] = [];
    for (const folder of workspaceFolders) {
      const order = await this.tasksJsonService.getTaskOrder(folder);
      allOrders.push(...order);
    }

    this.cachedTaskOrder = allOrders;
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

    // Group tasks using overrides from tasks.json for real-time reflection
    const groups = this.groupTasksWithOverrides(tasks);

    // Sort group names
    const sortedGroupNames = this.taskGrouper.sortGroupNames(
      Array.from(groups.keys()),
    );

    // Use custom order if available, otherwise use default sorted order
    const groupNames = this.groupOrderService
      ? this.getOrderedGroupNames(groups, this.groupOrderService.getOrder())
      : sortedGroupNames;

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
   * Group tasks using overrides from tasks.json
   */
  private groupTasksWithOverrides(
    tasks: vscode.Task[],
  ): Map<string, vscode.Task[]> {
    const groups = new Map<string, vscode.Task[]>();

    for (const task of tasks) {
      const groupName = this.getTaskGroupNameWithOverride(task);
      const existing = groups.get(groupName);
      if (existing !== undefined) {
        existing.push(task);
      } else {
        groups.set(groupName, [task]);
      }
    }

    return groups;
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

    // Handle special groups - these items are not draggable to other groups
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

    // Handle regular groups - use overrides for real-time reflection
    const groups = this.groupTasksWithOverrides(cachedTasks);
    const tasksInGroup = groups.get(groupName) ?? [];

    // Sort tasks by order in tasks.json if available
    const sortedTasks = this.sortTasksByOrder(tasksInGroup);

    return sortedTasks.map(this.createItemWithSourceGroup(groupName));
  }

  /**
   * Sort tasks by their order in tasks.json, falling back to alphabetical order
   */
  private sortTasksByOrder(tasks: vscode.Task[]): vscode.Task[] {
    if (this.cachedTaskOrder.length === 0) {
      // No custom order, sort alphabetically by name
      return [...tasks].sort((a, b) => a.name.localeCompare(b.name));
    }

    return [...tasks].sort((a, b) => {
      const aIndex = this.findTaskOrderIndex(a);
      const bIndex = this.findTaskOrderIndex(b);
      return aIndex - bIndex;
    });
  }

  /**
   * Find the order index of a task in the cached order
   */
  private findTaskOrderIndex(task: vscode.Task): number {
    const name = task.name;
    const fullLabel = `${task.source}: ${name}`;

    // Try exact match
    let index = this.cachedTaskOrder.indexOf(fullLabel);
    if (index !== -1) {
      return index;
    }

    // Try just the name
    index = this.cachedTaskOrder.indexOf(name);
    if (index !== -1) {
      return index;
    }

    // Try finding by endsWith
    index = this.cachedTaskOrder.findIndex((label) =>
      label.endsWith(`: ${name}`),
    );
    if (index !== -1) {
      return index;
    }

    // Not found, put at end
    return Number.MAX_SAFE_INTEGER;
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
