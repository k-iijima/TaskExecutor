import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

/**
 * タスクツリーの項目を表すクラス
 */
export class TaskTreeItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly task?: vscode.Task,
        public readonly groupName?: string
    ) {
        super(label, collapsibleState);

        if (task) {
            // タスク項目の設定
            this.contextValue = 'task';
            this.tooltip = this.getTaskTooltip(task);
            this.iconPath = new vscode.ThemeIcon('symbol-event');
            this.command = {
                command: 'taskexecutor.openTaskDefinition',
                title: 'Open Task Definition',
                arguments: [task]
            };
        } else if (groupName) {
            // グループ項目の設定
            this.contextValue = 'taskGroup';
            this.iconPath = new vscode.ThemeIcon('folder');
        }
    }

    private getTaskTooltip(task: vscode.Task): string {
        const parts: string[] = [];
        parts.push(`Name: ${task.name}`);
        parts.push(`Source: ${task.source}`);
        if (task.definition.type) {
            parts.push(`Type: ${task.definition.type}`);
        }
        if (task.group) {
            parts.push(`Group: ${this.getGroupDisplayName(task.group)}`);
        }
        return parts.join('\n');
    }

    private getGroupDisplayName(group: vscode.TaskGroup): string {
        if (group === vscode.TaskGroup.Build) {
            return 'Build';
        } else if (group === vscode.TaskGroup.Test) {
            return 'Test';
        } else if (group === vscode.TaskGroup.Clean) {
            return 'Clean';
        } else if (group === vscode.TaskGroup.Rebuild) {
            return 'Rebuild';
        }
        return 'Other';
    }
}

/**
 * タスクツリーデータプロバイダー
 */
export class TaskTreeProvider implements vscode.TreeDataProvider<TaskTreeItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<TaskTreeItem | undefined | null | void> = new vscode.EventEmitter<TaskTreeItem | undefined | null | void>();
    readonly onDidChangeTreeData: vscode.Event<TaskTreeItem | undefined | null | void> = this._onDidChangeTreeData.event;

    private groupedView: boolean = true;
    private cachedTasks: vscode.Task[] = [];

    constructor() {}

    /**
     * ツリーを更新
     */
    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    /**
     * グループ表示の切り替え
     */
    toggleGroupedView(): void {
        this.groupedView = !this.groupedView;
        this.refresh();
    }

    /**
     * グループ表示かどうかを取得
     */
    isGroupedView(): boolean {
        return this.groupedView;
    }

    getTreeItem(element: TaskTreeItem): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: TaskTreeItem): Promise<TaskTreeItem[]> {
        if (!element) {
            // ルートレベル
            return this.getRootItems();
        } else if (element.groupName) {
            // グループ内のタスク
            return this.getTasksInGroup(element.groupName);
        }
        return [];
    }

    private async getRootItems(): Promise<TaskTreeItem[]> {
        // タスクを取得
        this.cachedTasks = await vscode.tasks.fetchTasks();

        if (this.cachedTasks.length === 0) {
            return [new TaskTreeItem('No tasks found', vscode.TreeItemCollapsibleState.None)];
        }

        if (this.groupedView) {
            // グループ化表示
            return this.getGroupedItems();
        } else {
            // フラット表示
            return this.getFlatItems();
        }
    }

    private getGroupedItems(): TaskTreeItem[] {
        const groups = new Map<string, vscode.Task[]>();

        // タスクをグループ別に分類
        for (const task of this.cachedTasks) {
            const groupName = this.getTaskGroupName(task);
            if (!groups.has(groupName)) {
                groups.set(groupName, []);
            }
            groups.get(groupName)!.push(task);
        }

        // グループをソートしてTreeItemを作成
        const sortedGroups = Array.from(groups.keys()).sort((a, b) => {
            // 標準グループを優先
            const order = ['Build', 'Test', 'Clean', 'Rebuild', 'None', 'Other'];
            const aIndex = order.indexOf(a) !== -1 ? order.indexOf(a) : order.length;
            const bIndex = order.indexOf(b) !== -1 ? order.indexOf(b) : order.length;
            return aIndex - bIndex;
        });

        return sortedGroups.map(groupName => 
            new TaskTreeItem(
                `${groupName} (${groups.get(groupName)!.length})`,
                vscode.TreeItemCollapsibleState.Expanded,
                undefined,
                groupName
            )
        );
    }

    private getFlatItems(): TaskTreeItem[] {
        return this.cachedTasks
            .sort((a, b) => a.name.localeCompare(b.name))
            .map(task => 
                new TaskTreeItem(
                    task.name,
                    vscode.TreeItemCollapsibleState.None,
                    task
                )
            );
    }

    private getTasksInGroup(groupName: string): TaskTreeItem[] {
        return this.cachedTasks
            .filter(task => this.getTaskGroupName(task) === groupName)
            .sort((a, b) => a.name.localeCompare(b.name))
            .map(task => 
                new TaskTreeItem(
                    task.name,
                    vscode.TreeItemCollapsibleState.None,
                    task
                )
            );
    }

    private getTaskGroupName(task: vscode.Task): string {
        if (!task.group) {
            return 'None';
        }

        // TaskGroupのIDを取得
        const group = task.group;
        if (group === vscode.TaskGroup.Build) {
            return 'Build';
        } else if (group === vscode.TaskGroup.Test) {
            return 'Test';
        } else if (group === vscode.TaskGroup.Clean) {
            return 'Clean';
        } else if (group === vscode.TaskGroup.Rebuild) {
            return 'Rebuild';
        }

        // 他の場合はソース名をグループとして使用
        return task.source || 'Other';
    }
}
