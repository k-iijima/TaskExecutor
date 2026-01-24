import * as vscode from "vscode";
import { parse } from "jsonc-parser";
import type { ITaskFetcher, NotificationLevel } from "../types.js";
import type {
  IServiceContainer,
  IConfigService,
  ILoggingService,
  INotificationService,
  IJsonParserService,
} from "../services/index.js";
import {
  setServicesForTesting,
  getActiveContext,
  restoreActiveContext,
  isServicesInitialized,
  initializeServices,
  getServicesForContext,
} from "../services/index.js";
import type {
  ConfigKey,
  DefaultConfigValues,
} from "../services/ConfigService.js";

/**
 * Test-specific default configuration values
 * These are independent of production defaults to prevent
 * tests from being coupled to implementation details
 */
export const TEST_CONFIG_DEFAULTS: DefaultConfigValues = {
  REFRESH_DEBOUNCE_MS: 300,
  DEFAULT_GROUPED_VIEW: true,
  SHOW_NOTIFICATIONS: "errors" as NotificationLevel,
  DEBUG_LOG: false,
};

/**
 * Test utilities for TaskTreeProvider
 * These utilities are only meant to be used in test environments
 */

/**
 * Create a mock extension context for testing
 */
export function createMockExtensionContext(): vscode.ExtensionContext {
  const subscriptions: vscode.Disposable[] = [];
  return {
    subscriptions,
    extensionPath: "/mock/extension/path",
    extensionUri: vscode.Uri.file("/mock/extension/path"),
    globalState: {
      get: () => undefined,
      update: () => Promise.resolve(),
      keys: () => [],
      setKeysForSync: () => {},
    },
    workspaceState: {
      get: () => undefined,
      update: () => Promise.resolve(),
      keys: () => [],
    },
    secrets: {
      get: () => Promise.resolve(undefined),
      store: () => Promise.resolve(),
      delete: () => Promise.resolve(),
      keys: () => Promise.resolve([]),
      onDidChange: new vscode.EventEmitter<vscode.SecretStorageChangeEvent>()
        .event,
    },
    extensionMode: vscode.ExtensionMode.Test,
    storageUri: undefined,
    storagePath: undefined,
    globalStorageUri: vscode.Uri.file("/mock/global/storage"),
    globalStoragePath: "/mock/global/storage",
    logUri: vscode.Uri.file("/mock/log"),
    logPath: "/mock/log",
    asAbsolutePath: (p: string) => `/mock/extension/path/${p}`,
    extension: {} as vscode.Extension<unknown>,
    environmentVariableCollection:
      {} as vscode.GlobalEnvironmentVariableCollection,
    languageModelAccessInformation: {} as vscode.LanguageModelAccessInformation,
  } as vscode.ExtensionContext;
}

/**
 * Create a mock notification service that captures messages
 */
export function createMockNotificationService(): INotificationService & {
  messages: { type: string; message: string }[];
} {
  const messages: { type: string; message: string }[] = [];
  return {
    messages,
    showInfo: (msg: string) => messages.push({ type: "info", message: msg }),
    showWarning: (msg: string) =>
      messages.push({ type: "warning", message: msg }),
    showError: (msg: string) => messages.push({ type: "error", message: msg }),
    dispose: () => {
      // No resources to dispose in mock
    },
  };
}

/**
 * Create a mock config service
 * Uses test-specific defaults to avoid coupling to production implementation
 */
export function createMockConfigService(
  overrides: Partial<DefaultConfigValues> = {},
): IConfigService {
  const config: DefaultConfigValues = { ...TEST_CONFIG_DEFAULTS, ...overrides };
  const emitter = new vscode.EventEmitter<vscode.ConfigurationChangeEvent>();
  let disposed = false;
  return {
    get: <K extends ConfigKey>(key: K): DefaultConfigValues[K] => {
      return config[key];
    },
    getConfiguration: () => vscode.workspace.getConfiguration("taskExecutor"),
    onDidChangeConfiguration: emitter.event,
    dispose: () => {
      if (disposed) {
        return; // Prevent double disposal
      }
      disposed = true;
      emitter.dispose();
    },
  };
}

/**
 * Create a mock logging service
 * Uses a mock output channel to avoid VS Code DisposableStore warnings
 */
export function createMockLoggingService(): ILoggingService & {
  logs: { message: string; level: string }[];
} {
  const logs: { message: string; level: string }[] = [];
  let disposed = false;

  // Create a mock output channel that doesn't interact with VS Code's internals
  const mockOutputChannel: vscode.OutputChannel = {
    name: "TaskExecutor-Test",
    append: () => {},
    appendLine: () => {},
    clear: () => {},
    replace: () => {},
    show: () => {},
    hide: () => {},
    dispose: () => {},
  };

  return {
    logs,
    log: (message: string, level = "info") => {
      logs.push({ message, level });
    },
    logError: (context: string, error: unknown, level = "error") => {
      logs.push({
        message: `${context}: ${error instanceof Error ? error.message : String(error)}`,
        level,
      });
    },
    getOutputChannel: () => mockOutputChannel,
    dispose: () => {
      if (disposed) {
        return; // Prevent double disposal
      }
      disposed = true;
    },
  };
}

/**
 * Create a mock JSON parser service
 * Uses jsonc-parser to support JSON with comments for accurate testing
 */
export function createMockJsonParserService(): IJsonParserService {
  return {
    parseJsonc: <T>(text: string): T | undefined => {
      if (text === "") {
        return undefined;
      }
      try {
        // Use jsonc-parser which supports comments and trailing commas
        return parse(text) as T;
      } catch {
        return undefined;
      }
    },
    findTaskPosition: () => undefined,
    dispose: () => {
      // No resources to dispose in mock
    },
  };
}

/**
 * Create a mock service container for testing
 * Each mock container is independent and tracks its own disposed state
 */
export function createMockServiceContainer(): IServiceContainer & {
  notification: INotificationService & {
    messages: { type: string; message: string }[];
  };
  logging: ILoggingService & { logs: { message: string; level: string }[] };
} {
  const config = createMockConfigService();
  const logging = createMockLoggingService();
  const notification = createMockNotificationService();
  const jsonParser = createMockJsonParserService();
  let disposed = false;

  return {
    config,
    logging,
    notification,
    jsonParser,
    dispose: () => {
      if (disposed) {
        return; // Prevent double disposal
      }
      disposed = true;
      config.dispose();
      logging.dispose();
      notification.dispose();
      jsonParser.dispose();
    },
  };
}

/**
 * Create a mock service container with a custom notification service
 * Useful for tests that need to capture notification messages
 */
export function createMockServiceContainerWithNotification(
  customNotification: INotificationService,
): IServiceContainer {
  const config = createMockConfigService();
  const logging = createMockLoggingService();
  const jsonParser = createMockJsonParserService();
  let disposed = false;

  return {
    config,
    logging,
    notification: customNotification,
    jsonParser,
    dispose: () => {
      if (disposed) {
        return;
      }
      disposed = true;
      config.dispose();
      logging.dispose();
      customNotification.dispose();
      jsonParser.dispose();
    },
  };
}

// Shared mock context for testing - create fresh for each test session
let mockContext: vscode.ExtensionContext | undefined;
// Original active context saved before test setup
let savedActiveContext: vscode.ExtensionContext | undefined;
// Track if we have an active mock setup
let mockSetupActive = false;

/**
 * Get or create a mock extension context for testing
 * Also saves the current active context for later restoration
 */
export function getMockExtensionContext(): vscode.ExtensionContext {
  // Save the original context if not already saved and creating new mock
  if (mockContext === undefined) {
    savedActiveContext ??= getActiveContext();
    mockContext = createMockExtensionContext();
  }
  return mockContext;
}

/**
 * Setup mock services for testing
 * Returns a cleanup function to restore original services
 */
export function setupMockServices(): IServiceContainer & {
  notification: INotificationService & {
    messages: { type: string; message: string }[];
  };
  logging: ILoggingService & { logs: { message: string; level: string }[] };
} {
  // Clean up any existing mock setup first to prevent leaks
  if (mockSetupActive) {
    cleanupMockServices();
  }

  const mockContainer = createMockServiceContainer();
  const context = getMockExtensionContext();
  setServicesForTesting(context, mockContainer);
  mockSetupActive = true;
  return mockContainer;
}

/**
 * Cleanup mock services after testing
 * Restores the original active context if one was saved
 */
export function cleanupMockServices(): void {
  if (!mockSetupActive) {
    return; // Nothing to clean up
  }

  if (mockContext !== undefined) {
    // Clear services but don't call disposeServices which tries to dispose already disposed container
    setServicesForTesting(mockContext, undefined);
    // Reset mock context for next test
    mockContext = undefined;
  }

  mockSetupActive = false;

  // Restore original active context (prioritize saved context, fallback to real extension context)
  const contextToRestore = savedActiveContext ?? realExtensionContextRef;
  if (contextToRestore !== undefined) {
    restoreActiveContext(contextToRestore);
    // Also restore the service container mapping for the context
    if (realServiceContainerRef !== undefined) {
      setServicesForTesting(contextToRestore, realServiceContainerRef);
    }
  }
  savedActiveContext = undefined;
}

// Reference to the real extension context saved after first activation
let realExtensionContextRef: vscode.ExtensionContext | undefined;
// Reference to the real service container saved after first activation
let realServiceContainerRef: IServiceContainer | undefined;

/**
 * Ensure extension is activated and services are initialized
 * This should be called in suiteSetup for tests that need real services
 */
export async function ensureExtensionActivated(): Promise<void> {
  // Clean up any active mock services first to avoid conflicts
  if (mockSetupActive) {
    cleanupMockServices();
  }

  const extension = vscode.extensions.getExtension("kiijima.taskexecutor");
  if (extension === undefined) {
    throw new Error("Extension kiijima.taskexecutor not found");
  }

  // Activate if not already active
  if (!extension.isActive) {
    await extension.activate();
  }

  // Save reference to real context and service container if we haven't saved them yet
  const currentContext = getActiveContext();
  if (currentContext !== undefined && realExtensionContextRef === undefined) {
    realExtensionContextRef = currentContext;
    // Also save the real service container
    realServiceContainerRef = getServicesForContext(currentContext);
  }

  // If services are not initialized (e.g., after cleanup), restore from saved real context
  if (!isServicesInitialized()) {
    if (
      realExtensionContextRef !== undefined &&
      realServiceContainerRef !== undefined
    ) {
      // Restore both the context and the service container mapping
      setServicesForTesting(realExtensionContextRef, realServiceContainerRef);
    }

    // If still not initialized, create fallback
    if (!isServicesInitialized()) {
      const fallbackContext = createMockExtensionContext();
      initializeServices(fallbackContext);
    }
  }
}

/**
 * Create a mock task for testing
 * @param name - Task name
 * @param type - Task type (default: "shell")
 * @param source - Task source (default: "Workspace")
 * @param command - Shell command (optional)
 * @param group - Task group (optional)
 */
export function createMockTask(
  name: string,
  type: string = "shell",
  source: string = "Workspace",
  command?: string,
  group?: vscode.TaskGroup,
): vscode.Task {
  const execution = command ? new vscode.ShellExecution(command) : undefined;
  const task = new vscode.Task(
    { type },
    vscode.TaskScope.Workspace,
    name,
    source,
    execution,
  );
  if (group) {
    task.group = group;
  }
  return task;
}

/**
 * Create a mock task fetcher that returns predefined tasks
 * @param tasks - Array of tasks to return
 */
export function createMockTaskFetcher(tasks: vscode.Task[]): ITaskFetcher {
  return {
    fetchTasks: () => Promise.resolve(tasks),
  };
}

/**
 * Create a mock task with ProcessExecution for testing
 * @param name - Task name
 * @param process - Process to execute
 * @param args - Process arguments (default: [])
 * @param source - Task source (default: "Workspace")
 */
export function createMockProcessTask(
  name: string,
  process: string,
  args: string[] = [],
  source: string = "Workspace",
): vscode.Task {
  const taskDefinition: vscode.TaskDefinition = { type: "process" };
  const execution = new vscode.ProcessExecution(process, args);

  return new vscode.Task(
    taskDefinition,
    vscode.TaskScope.Workspace,
    name,
    source,
    execution,
  );
}
