import * as vscode from "vscode";
import type { IConfigService } from "./ConfigService.js";
import type { NotificationLevel, IDisposable } from "../types.js";

/**
 * Interface for notification service
 */
export interface INotificationService extends IDisposable {
  showInfo(message: string): void;
  showWarning(message: string): void;
  showError(message: string): void;
}

/**
 * Notification service implementation using VS Code APIs
 * Respects the notification level configuration
 */
export class NotificationService implements INotificationService {
  private readonly configService: IConfigService;

  constructor(configService: IConfigService) {
    this.configService = configService;
  }

  showInfo(message: string): void {
    const level = this.getLevel();
    if (level === "all") {
      vscode.window.showInformationMessage(message);
    }
  }

  showWarning(message: string): void {
    const level = this.getLevel();
    if (level === "all" || level === "errors") {
      vscode.window.showWarningMessage(message);
    }
  }

  showError(message: string): void {
    const level = this.getLevel();
    if (level === "all" || level === "errors") {
      vscode.window.showErrorMessage(message);
    }
  }

  private getLevel(): NotificationLevel {
    return this.configService.get("SHOW_NOTIFICATIONS");
  }

  dispose(): void {
    // No resources to dispose, but required by IDisposable
  }
}
