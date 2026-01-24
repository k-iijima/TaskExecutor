/**
 * Services module - centralized service exports
 *
 * Service Initialization:
 * Services are managed by ServiceContainer which handles:
 * - Dependency injection
 * - Lifecycle management
 * - Proper disposal order
 *
 * Usage:
 * 1. Call initializeServices(context) during extension activation
 * 2. Use getServices() or convenience functions to access services
 * 3. Services are automatically disposed via context.subscriptions
 */

// Service Container - main entry point
export {
  ServiceContainer,
  initializeServices,
  getServices,
  getServicesForContext,
  setServicesForTesting,
  isServicesInitialized,
  disposeServices,
  getConfigService,
  getLoggingService,
  getNotificationService,
  getJsonParserService,
  log,
  logError,
  showInfo,
  showWarning,
  showError,
  getActiveContext,
  restoreActiveContext,
  type IServiceContainer,
} from "./ServiceContainer.js";

// Individual service exports for type usage and testing
export {
  ConfigService,
  CONFIG_SECTION,
  CONFIG_KEYS,
  DEFAULT_CONFIG,
  CONFIG_CONSTRAINTS,
  type ConfigKey,
  type IConfigService,
} from "./ConfigService.js";

export {
  NotificationService,
  type INotificationService,
} from "./NotificationService.js";

export {
  LoggingService,
  formatError,
  type ILoggingService,
} from "./LoggingService.js";

// Re-export LogLevel from types for convenience
export type { LogLevel } from "../types.js";

export {
  JsonParserService,
  type IJsonParserService,
} from "./JsonParserService.js";

export {
  TaskHistoryService,
  matchesTaskIdentifier,
  type ITaskHistoryService,
  type TaskIdentifier,
} from "./TaskHistoryService.js";

export {
  GroupOrderService,
  type IGroupOrderService,
} from "./GroupOrderService.js";

export {
  TasksJsonService,
  type ITasksJsonService,
  type TaskJsonDefinition,
  type TasksJsonContent,
} from "./TasksJsonService.js";

// Re-export IDisposable from types for convenience
export type { IDisposable } from "../types.js";
