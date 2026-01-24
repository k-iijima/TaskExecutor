import * as vscode from "vscode";
import { GROUP_ORDER } from "../constants.js";

/**
 * Interface for group order management
 */
export interface IGroupOrderService extends vscode.Disposable {
  /**
   * Get the current group order
   */
  getOrder(): string[];

  /**
   * Set the group order
   */
  setOrder(order: string[]): Promise<void>;

  /**
   * Move a group to a new position
   * @param groupName The name of the group to move
   * @param targetIndex The target index position
   */
  moveGroup(groupName: string, targetIndex: number): Promise<void>;

  /**
   * Reset to default order
   */
  resetToDefault(): Promise<void>;

  /**
   * Event fired when group order changes
   */
  readonly onDidChangeOrder: vscode.Event<void>;
}

const STORAGE_KEY = "taskexecutor.groupOrder";

/**
 * Service for managing and persisting group order
 */
export class GroupOrderService implements IGroupOrderService {
  private readonly _onDidChangeOrder = new vscode.EventEmitter<void>();
  readonly onDidChangeOrder = this._onDidChangeOrder.event;

  private order: string[];
  private readonly context: vscode.ExtensionContext;

  constructor(context: vscode.ExtensionContext) {
    this.context = context;
    // Load saved order or use default
    const savedOrder = context.workspaceState.get<string[]>(STORAGE_KEY);
    this.order = savedOrder ?? [...GROUP_ORDER];
  }

  getOrder(): string[] {
    return [...this.order];
  }

  async setOrder(order: string[]): Promise<void> {
    this.order = [...order];
    await this.context.workspaceState.update(STORAGE_KEY, this.order);
    this._onDidChangeOrder.fire();
  }

  async moveGroup(groupName: string, targetIndex: number): Promise<void> {
    const currentIndex = this.order.indexOf(groupName);
    if (currentIndex === -1) {
      return;
    }

    // Remove from current position
    const newOrder = [...this.order];
    newOrder.splice(currentIndex, 1);

    // Insert at new position
    const insertIndex = Math.max(0, Math.min(targetIndex, newOrder.length));
    newOrder.splice(insertIndex, 0, groupName);

    await this.setOrder(newOrder);
  }

  async resetToDefault(): Promise<void> {
    await this.setOrder([...GROUP_ORDER]);
  }

  dispose(): void {
    this._onDidChangeOrder.dispose();
  }
}
