import * as vscode from "vscode";
import type { NotificationLevel, IDisposable } from "../types.js";

/**
 * Configuration section name
 */
export const CONFIG_SECTION = "taskExecutor";

/**
 * Configuration keys mapping type
 */
export interface ConfigKeysMap {
  readonly REFRESH_DEBOUNCE_MS: "refreshDebounceMs";
  readonly DEFAULT_GROUPED_VIEW: "defaultGroupedView";
  readonly SHOW_NOTIFICATIONS: "showNotifications";
  readonly DEBUG_LOG: "debugLog";
}

/**
 * Configuration keys mapping
 */
export const CONFIG_KEYS: ConfigKeysMap = {
  REFRESH_DEBOUNCE_MS: "refreshDebounceMs",
  DEFAULT_GROUPED_VIEW: "defaultGroupedView",
  SHOW_NOTIFICATIONS: "showNotifications",
  DEBUG_LOG: "debugLog",
};

/**
 * Default configuration values type
 */
export interface DefaultConfigValues {
  readonly REFRESH_DEBOUNCE_MS: number;
  readonly DEFAULT_GROUPED_VIEW: boolean;
  readonly SHOW_NOTIFICATIONS: NotificationLevel;
  readonly DEBUG_LOG: boolean;
}

/**
 * Default configuration values
 */
export const DEFAULT_CONFIG: DefaultConfigValues = {
  REFRESH_DEBOUNCE_MS: 300,
  DEFAULT_GROUPED_VIEW: true,
  SHOW_NOTIFICATIONS: "errors",
  DEBUG_LOG: false,
};

/**
 * Configuration constraint type
 */
export interface NumericConstraint {
  readonly min: number;
  readonly max: number;
}

/**
 * Configuration value constraints
 */
export const CONFIG_CONSTRAINTS: Readonly<{
  REFRESH_DEBOUNCE_MS: NumericConstraint;
}> = {
  REFRESH_DEBOUNCE_MS: {
    min: 50,
    max: 5000,
  },
};

/**
 * Type for configuration keys
 */
export type ConfigKey = keyof typeof DEFAULT_CONFIG;

/**
 * Interface for configuration service
 */
export interface IConfigService extends IDisposable {
  get<K extends ConfigKey>(key: K): (typeof DEFAULT_CONFIG)[K];
  getConfiguration(): vscode.WorkspaceConfiguration;
  onDidChangeConfiguration: vscode.Event<vscode.ConfigurationChangeEvent>;
}

/**
 * Centralized configuration service for the extension
 * Provides type-safe access to all configuration values with validation
 */
export class ConfigService implements IConfigService, vscode.Disposable {
  private readonly _onDidChangeConfiguration =
    new vscode.EventEmitter<vscode.ConfigurationChangeEvent>();
  readonly onDidChangeConfiguration = this._onDidChangeConfiguration.event;
  private readonly disposables: vscode.Disposable[] = [];

  constructor() {
    // Listen for configuration changes and forward relevant ones
    const configListener = vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration(CONFIG_SECTION)) {
        this._onDidChangeConfiguration.fire(e);
      }
    });
    this.disposables.push(configListener);
  }

  /**
   * Get a configuration value with type safety and validation
   * @param key - The configuration key
   * @returns The configuration value with proper type
   */
  get<K extends ConfigKey>(key: K): (typeof DEFAULT_CONFIG)[K] {
    const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
    const rawValue = config.get(CONFIG_KEYS[key], DEFAULT_CONFIG[key]);

    // Validate numeric constraints
    if (key === "REFRESH_DEBOUNCE_MS") {
      const constraints = CONFIG_CONSTRAINTS.REFRESH_DEBOUNCE_MS;
      const numValue = rawValue as number;
      const clampedValue = Math.max(
        constraints.min,
        Math.min(constraints.max, numValue),
      );
      return clampedValue as (typeof DEFAULT_CONFIG)[K];
    }

    return rawValue;
  }

  /**
   * Get the raw workspace configuration object
   * @returns The VS Code workspace configuration
   */
  getConfiguration(): vscode.WorkspaceConfiguration {
    return vscode.workspace.getConfiguration(CONFIG_SECTION);
  }

  dispose(): void {
    this._onDidChangeConfiguration.dispose();
    for (const disposable of this.disposables) {
      disposable.dispose();
    }
    this.disposables.length = 0;
  }
}
