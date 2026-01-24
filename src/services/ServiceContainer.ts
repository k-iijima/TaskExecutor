import type * as vscode from "vscode";
import { ConfigService, type IConfigService } from "./ConfigService.js";
import { LoggingService, type ILoggingService } from "./LoggingService.js";
import {
  NotificationService,
  type INotificationService,
} from "./NotificationService.js";
import {
  JsonParserService,
  type IJsonParserService,
} from "./JsonParserService.js";
import type { IDisposable } from "../types.js";

/**
 * Service container for dependency injection
 * Manages all service instances and their lifecycle
 */
export interface IServiceContainer extends IDisposable {
  readonly config: IConfigService;
  readonly logging: ILoggingService;
  readonly notification: INotificationService;
  readonly jsonParser: IJsonParserService;
}

/**
 * Creates and manages all service instances
 * Services are created in dependency order:
 * 1. ConfigService - No dependencies
 * 2. LoggingService - Depends on ConfigService
 * 3. NotificationService - Depends on ConfigService
 * 4. JsonParserService - Depends on LoggingService
 */
export class ServiceContainer implements IServiceContainer {
  readonly config: IConfigService;
  readonly logging: ILoggingService;
  readonly notification: INotificationService;
  readonly jsonParser: IJsonParserService;
  private disposed = false;

  constructor() {
    // Initialize services in dependency order
    this.config = new ConfigService();
    this.logging = new LoggingService(this.config);
    this.notification = new NotificationService(this.config);
    this.jsonParser = new JsonParserService(this.logging);
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;

    // Dispose in reverse order of creation
    this.jsonParser.dispose();
    this.notification.dispose();
    this.logging.dispose();
    this.config.dispose();
  }
}

/**
 * WeakMap to store ServiceContainer instances associated with ExtensionContext
 * This avoids global state while allowing context-based service access
 */
const contextServiceMap = new WeakMap<
  vscode.ExtensionContext,
  IServiceContainer
>();

/**
 * Current active context reference using WeakRef for safer memory management
 * WeakRef allows the context to be garbage collected if no other references exist
 * This reduces the risk of memory leaks and stale references in testing scenarios
 */
let currentContextRef: WeakRef<vscode.ExtensionContext> | undefined;

/**
 * Get the current active context from WeakRef
 * @returns The context if still alive, undefined otherwise
 */
function getCurrentContext(): vscode.ExtensionContext | undefined {
  return currentContextRef?.deref();
}

/**
 * Set the current active context
 * @param context - The context to set, or undefined to clear
 */
function setCurrentContext(context: vscode.ExtensionContext | undefined): void {
  currentContextRef = context !== undefined ? new WeakRef(context) : undefined;
}

/**
 * Initialize the service container and associate it with the extension context
 * Must be called during extension activation
 * @param context - The VS Code extension context
 * @returns The initialized service container
 */
export function initializeServices(
  context: vscode.ExtensionContext,
): IServiceContainer {
  // Check if already initialized for this context
  const existing = contextServiceMap.get(context);
  if (existing !== undefined) {
    return existing;
  }

  const container = new ServiceContainer();
  contextServiceMap.set(context, container);
  setCurrentContext(context);

  // Register container for disposal when extension deactivates
  context.subscriptions.push(container);

  return container;
}

/**
 * Get the service container for a specific context
 * @param context - The VS Code extension context
 * @returns The service container or undefined if not initialized
 */
export function getServicesForContext(
  context: vscode.ExtensionContext,
): IServiceContainer | undefined {
  return contextServiceMap.get(context);
}

/**
 * Get the current active service container
 * @throws Error if services are not initialized
 * @returns The active service container
 */
export function getServices(): IServiceContainer {
  const context = getCurrentContext();
  if (context === undefined) {
    throw new Error(
      "Services not initialized. Call initializeServices(context) first.",
    );
  }
  const container = contextServiceMap.get(context);
  if (container === undefined) {
    throw new Error("Service container not found for active context.");
  }
  return container;
}

/**
 * Check if services are initialized
 * @returns True if services are available
 */
export function isServicesInitialized(): boolean {
  const context = getCurrentContext();
  return context !== undefined && contextServiceMap.get(context) !== undefined;
}

/**
 * Set custom service container for testing
 * @param context - The extension context to associate with
 * @param container - The custom service container (or undefined to clear)
 */
export function setServicesForTesting(
  context: vscode.ExtensionContext,
  container: IServiceContainer | undefined,
): void {
  if (container === undefined) {
    contextServiceMap.delete(context);
    const current = getCurrentContext();
    if (current === context) {
      setCurrentContext(undefined);
    }
  } else {
    contextServiceMap.set(context, container);
    setCurrentContext(context);
  }
}

/**
 * Dispose and clear services for a context
 * Called automatically via context.subscriptions, but can be called manually
 * @param context - The extension context
 */
export function disposeServices(context?: vscode.ExtensionContext): void {
  const ctx = context ?? getCurrentContext();
  if (ctx === undefined) {
    return;
  }

  const container = contextServiceMap.get(ctx);
  if (container !== undefined) {
    container.dispose();
    contextServiceMap.delete(ctx);
  }

  const current = getCurrentContext();
  if (current === ctx) {
    setCurrentContext(undefined);
  }
}

// Convenience accessor functions
export function getConfigService(): IConfigService {
  return getServices().config;
}

export function getLoggingService(): ILoggingService {
  return getServices().logging;
}

export function getNotificationService(): INotificationService {
  return getServices().notification;
}

export function getJsonParserService(): IJsonParserService {
  return getServices().jsonParser;
}

// Convenience logging functions
export function log(
  message: string,
  level: "info" | "warn" | "error" | "debug" = "info",
): void {
  getLoggingService().log(message, level);
}

export function logError(
  context: string,
  error: unknown,
  level: "error" | "warn" = "error",
): void {
  getLoggingService().logError(context, error, level);
}

export function showInfo(message: string): void {
  getNotificationService().showInfo(message);
}

export function showWarning(message: string): void {
  getNotificationService().showWarning(message);
}

export function showError(message: string): void {
  getNotificationService().showError(message);
}

/**
 * Get the current active context (for testing purposes)
 * @returns The current active context or undefined
 */
export function getActiveContext(): vscode.ExtensionContext | undefined {
  return getCurrentContext();
}

/**
 * Restore active context (for testing purposes)
 * Used to restore the real context after testing with mock contexts
 * @param context - The context to restore as active
 */
export function restoreActiveContext(
  context: vscode.ExtensionContext | undefined,
): void {
  setCurrentContext(context);
}
