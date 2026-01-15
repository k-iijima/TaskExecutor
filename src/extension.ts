import * as vscode from 'vscode';
import { TaskTreeProvider } from './taskTreeProvider';

// 正規表現の特殊文字をエスケープ
function escapeRegExp(string: string): string {
	return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function activate(context: vscode.ExtensionContext) {
	console.log('TaskExecutor is now active!');

	// タスクツリープロバイダーの作成
	const taskTreeProvider = new TaskTreeProvider();

	// TreeViewの登録
	const treeView = vscode.window.createTreeView('taskExecutorView', {
		treeDataProvider: taskTreeProvider,
		showCollapseAll: true
	});

	// タスク更新コマンド
	const refreshCommand = vscode.commands.registerCommand('taskexecutor.refresh', () => {
		taskTreeProvider.refresh();
		vscode.window.showInformationMessage('Task list refreshed');
	});

	// タスクオブジェクトを取得するヘルパー関数
	const getTaskFromArg = (taskOrItem: vscode.Task | { task?: vscode.Task }): vscode.Task | undefined => {
		if ('task' in taskOrItem && taskOrItem.task) {
			return taskOrItem.task;
		}
		if ('name' in taskOrItem) {
			return taskOrItem as vscode.Task;
		}
		return undefined;
	};

	// シェルコマンドを取得するヘルパー関数
	const getShellCommand = (task: vscode.Task): string | undefined => {
		const execution = task.execution;
		if (execution instanceof vscode.ShellExecution) {
			if (typeof execution.commandLine === 'string') {
				return execution.commandLine;
			} else if (execution.command) {
				const cmd = typeof execution.command === 'string' ? execution.command : execution.command.value;
				const args = execution.args?.map(arg => typeof arg === 'string' ? arg : arg.value).join(' ') || '';
				return args ? `${cmd} ${args}` : cmd;
			}
		}
		return undefined;
	};

	// 新しいターミナルでタスク実行コマンド
	const runTaskNewTerminalCommand = vscode.commands.registerCommand('taskexecutor.runTaskNewTerminal', async (taskOrItem: vscode.Task | { task?: vscode.Task }) => {
		const task = getTaskFromArg(taskOrItem);
		if (task) {
			try {
				await vscode.tasks.executeTask(task);
				vscode.window.showInformationMessage(`Task "${task.name}" started in new terminal`);
			} catch (error) {
				vscode.window.showErrorMessage(`Failed to run task: ${error}`);
			}
		}
	});

	// アクティブターミナルでタスク実行コマンド
	const runTaskActiveTerminalCommand = vscode.commands.registerCommand('taskexecutor.runTaskActiveTerminal', async (taskOrItem: vscode.Task | { task?: vscode.Task }) => {
		const task = getTaskFromArg(taskOrItem);
		if (!task) {
			return;
		}

		const command = getShellCommand(task);
		if (!command) {
			vscode.window.showWarningMessage('This task does not have a shell command');
			return;
		}

		let terminal = vscode.window.activeTerminal;
		if (!terminal) {
			terminal = vscode.window.createTerminal('Task Executor');
		}
		terminal.show();
		terminal.sendText(command);
		vscode.window.showInformationMessage(`Task "${task.name}" sent to active terminal`);
	});

	// タスク定義を開くコマンド
	const openTaskDefinitionCommand = vscode.commands.registerCommand('taskexecutor.openTaskDefinition', async (task: vscode.Task) => {
		if (!task) {
			return;
		}

		try {
			// ワークスペースフォルダを取得
			const workspaceFolder = task.scope as vscode.WorkspaceFolder | undefined;
			if (!workspaceFolder || typeof workspaceFolder === 'number') {
				vscode.window.showWarningMessage('Cannot locate task definition file');
				return;
			}

			// tasks.jsonのパスを構築
			const tasksJsonPath = vscode.Uri.joinPath(workspaceFolder.uri, '.vscode', 'tasks.json');

			// ファイルが存在するか確認
			try {
				await vscode.workspace.fs.stat(tasksJsonPath);
			} catch {
				vscode.window.showWarningMessage('tasks.json not found');
				return;
			}

			// ファイルを開く
			const document = await vscode.workspace.openTextDocument(tasksJsonPath);
			const editor = await vscode.window.showTextDocument(document);

			// タスク名でファイル内を検索してジャンプ
			const text = document.getText();
			const taskLabelPattern = new RegExp(`"label"\\s*:\\s*"${escapeRegExp(task.name)}"`, 'i');
			const match = taskLabelPattern.exec(text);

			if (match) {
				const position = document.positionAt(match.index);
				editor.selection = new vscode.Selection(position, position);
				editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenter);
			}
		} catch (error) {
			vscode.window.showErrorMessage(`Failed to open task definition: ${error}`);
		}
	});

	// タスクをQuickPickから選択して実行
	const runTaskFromListCommand = vscode.commands.registerCommand('taskexecutor.runTaskFromList', async () => {
		const tasks = await vscode.tasks.fetchTasks();
		
		if (tasks.length === 0) {
			vscode.window.showInformationMessage('No tasks found');
			return;
		}

		const items = tasks.map(task => ({
			label: task.name,
			description: task.source,
			detail: task.definition.type ? `Type: ${task.definition.type}` : undefined,
			task: task
		}));

		const selected = await vscode.window.showQuickPick(items, {
			placeHolder: 'Select a task to run',
			matchOnDescription: true,
			matchOnDetail: true
		});

		if (selected) {
			try {
				await vscode.tasks.executeTask(selected.task);
				vscode.window.showInformationMessage(`Task "${selected.task.name}" started`);
			} catch (error) {
				vscode.window.showErrorMessage(`Failed to run task: ${error}`);
			}
		}
	});

	// グループ表示の切り替えコマンド
	const toggleGroupCommand = vscode.commands.registerCommand('taskexecutor.toggleGroup', () => {
		taskTreeProvider.toggleGroupedView();
		const mode = taskTreeProvider.isGroupedView() ? 'Grouped' : 'Flat';
		vscode.window.showInformationMessage(`Task view: ${mode}`);
	});

	// タスクの変更を監視して自動更新
	const taskStartListener = vscode.tasks.onDidStartTask(() => {
		taskTreeProvider.refresh();
	});

	const taskEndListener = vscode.tasks.onDidEndTask(() => {
		taskTreeProvider.refresh();
	});

	context.subscriptions.push(
		treeView,
		refreshCommand,
		runTaskNewTerminalCommand,
		runTaskActiveTerminalCommand,
		openTaskDefinitionCommand,
		runTaskFromListCommand,
		toggleGroupCommand,
		taskStartListener,
		taskEndListener
	);
}

export function deactivate() {}
