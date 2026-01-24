import * as vscode from "vscode";
import { TaskTreeProvider } from "./taskTreeProvider.js";
import { registerCommands, createDebouncedRefresh } from "./commands/index.js";
import {
  initializeServices,
  log,
  logError,
  isServicesInitialized,
  CONFIG_SECTION,
  TaskHistoryService,
  GroupOrderService,
  TasksJsonService,
} from "./services/index.js";
import type { IDebouncedRefresh } from "./types.js";

/**
 * Extension activation entry point
 */
export function activate(context: vscode.ExtensionContext): void {
  // Initialize all services first (associated with context)
  const services = initializeServices(context);
  const { config: configService, logging: loggingService } = services;

  log(vscode.l10n.t("log.extensionActive"));

  // Get initial configuration using ConfigService
  const defaultGroupedView = configService.get("DEFAULT_GROUPED_VIEW");
  // Use explicit type to allow ESLint to understand the variable can change
  let refreshDebounceMs: number = configService.get("REFRESH_DEBOUNCE_MS");

  // Create task tree provider
  const taskTreeProvider = new TaskTreeProvider(defaultGroupedView);

  // Create task history service for favorites and recent tasks
  const historyService = new TaskHistoryService(context);
  taskTreeProvider.setHistoryService(historyService);

  // Create group order service for drag and drop reordering
  const groupOrderService = new GroupOrderService(context);
  taskTreeProvider.setGroupOrderService(groupOrderService);

  // Create tasks.json service for task manipulation with backup support
  const tasksJsonService = new TasksJsonService();
  taskTreeProvider.setTasksJsonService(tasksJsonService);

  // Create tree view with drag and drop support
  const treeView = vscode.window.createTreeView("taskExecutorView", {
    treeDataProvider: taskTreeProvider,
    showCollapseAll: true,
    dragAndDropController: taskTreeProvider,
  });

  // Register output channel for disposal (managed solely through subscriptions)
  const outputChannel = loggingService.getOutputChannel();
  context.subscriptions.push(outputChannel);

  // Register all commands
  registerCommands(
    context,
    taskTreeProvider,
    historyService,
    groupOrderService,
    tasksJsonService,
  );

  // Setup debounced auto-refresh (mutable to allow reconfiguration)
  let debounceHandler: IDebouncedRefresh = createDebouncedRefresh(
    taskTreeProvider,
    refreshDebounceMs,
  );

  // Create a disposable for the debounce cleanup
  const debounceCleanup: vscode.Disposable = {
    dispose: () => {
      debounceHandler.cancel();
    },
  };

  // Watch for configuration changes
  const configChangeListener = vscode.workspace.onDidChangeConfiguration(
    (e) => {
      try {
        if (e.affectsConfiguration(CONFIG_SECTION)) {
          const newDebounceMs = configService.get("REFRESH_DEBOUNCE_MS");

          // Only recreate debounce handler if value changed
          if (newDebounceMs !== refreshDebounceMs) {
            log(
              vscode.l10n.t(
                "log.configurationChanged",
                String(refreshDebounceMs),
                String(newDebounceMs),
              ),
            );
            debounceHandler.cancel();
            refreshDebounceMs = newDebounceMs;
            debounceHandler = createDebouncedRefresh(
              taskTreeProvider,
              refreshDebounceMs,
            );
          }

          // Refresh to apply any view-related configuration changes
          taskTreeProvider.refresh();
        }
      } catch (error) {
        logError(vscode.l10n.t("log.errorHandlingConfigChange"), error);
      }
    },
  );

  // Trigger debounced refresh - debouncedRefresh is a synchronous function
  // that only schedules a timeout, so no error handling is needed
  const triggerRefresh = (): void => {
    debounceHandler.debouncedRefresh();
  };

  // Watch for task changes and record recent tasks
  const taskStartListener = vscode.tasks.onDidStartTask((e) => {
    triggerRefresh();
    // Record task in recent history
    historyService.recordRecentTask(e.execution.task).catch((error) => {
      logError("Failed to record recent task", error);
    });
  });
  const taskEndListener = vscode.tasks.onDidEndTask(triggerRefresh);

  // Watch for tasks.json changes
  const tasksJsonWatcher = vscode.workspace.createFileSystemWatcher(
    "**/.vscode/tasks.json",
  );
  const onTasksJsonChange = tasksJsonWatcher.onDidChange(triggerRefresh);
  const onTasksJsonCreate = tasksJsonWatcher.onDidCreate(triggerRefresh);
  const onTasksJsonDelete = tasksJsonWatcher.onDidDelete(triggerRefresh);

  // Register disposables - all cleanup happens through VS Code's subscription system
  // Order matters: taskTreeProvider should be disposed after treeView to avoid stale references
  context.subscriptions.push(
    treeView,
    taskTreeProvider,
    historyService,
    configChangeListener,
    taskStartListener,
    taskEndListener,
    tasksJsonWatcher,
    onTasksJsonChange,
    onTasksJsonCreate,
    onTasksJsonDelete,
    debounceCleanup,
  );
}

/**
 * Extension deactivation cleanup
 * Services are automatically disposed via context.subscriptions
 * Note: Logging before disposal as output channel may not be available after
 */
export function deactivate(): void {
  // Log before services are disposed (if still available)
  if (isServicesInitialized()) {
    try {
      log(vscode.l10n.t("log.extensionDeactivating"));
    } catch {
      // Ignore logging errors during deactivation
    }
  }
  // Services are automatically disposed via context.subscriptions
}
