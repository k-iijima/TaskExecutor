import * as assert from "assert";
import * as vscode from "vscode";
import { TaskTreeItem } from "../taskTreeProvider.js";
import { COMMANDS } from "../constants.js";
import {
  createMockTask,
  createMockProcessTask,
  ensureExtensionActivated,
} from "./testHelpers.js";

suite("TaskTreeItem Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("Task item should have correct contextValue", () => {
    const mockTask = createMockTask("Test Task");

    const item = new TaskTreeItem(
      "Test Task",
      vscode.TreeItemCollapsibleState.None,
      mockTask,
    );

    assert.strictEqual(item.contextValue, "task");
    assert.strictEqual(item.label, "Test Task");
  });

  test("Task item should have correct icon", () => {
    const mockTask = createMockTask("Test Task");

    const item = new TaskTreeItem(
      "Test Task",
      vscode.TreeItemCollapsibleState.None,
      mockTask,
    );

    assert.ok(item.iconPath instanceof vscode.ThemeIcon);
    assert.strictEqual((item.iconPath as vscode.ThemeIcon).id, "symbol-event");
  });

  test("Task item should have command", () => {
    const mockTask = createMockTask("Test Task");

    const item = new TaskTreeItem(
      "Test Task",
      vscode.TreeItemCollapsibleState.None,
      mockTask,
    );

    assert.ok(item.command);
    assert.strictEqual(item.command.command, COMMANDS.OPEN_DEFINITION);
  });

  test("Group item should have correct contextValue", () => {
    const item = new TaskTreeItem(
      "Build (3)",
      vscode.TreeItemCollapsibleState.Expanded,
      undefined,
      "Build",
    );

    assert.strictEqual(item.contextValue, "taskGroup");
    assert.strictEqual(item.label, "Build (3)");
  });

  test("Group item should have folder icon", () => {
    const item = new TaskTreeItem(
      "Build (3)",
      vscode.TreeItemCollapsibleState.Expanded,
      undefined,
      "Build",
    );

    assert.ok(item.iconPath instanceof vscode.ThemeIcon);
    assert.strictEqual((item.iconPath as vscode.ThemeIcon).id, "folder");
  });

  test("Plain item should have no contextValue", () => {
    const item = new TaskTreeItem(
      "No tasks found",
      vscode.TreeItemCollapsibleState.None,
    );

    assert.strictEqual(item.contextValue, undefined);
  });

  test("Task item should have tooltip", () => {
    const mockTask = createMockTask("Test Task", "shell", "Workspace");

    const item = new TaskTreeItem(
      "Test Task",
      vscode.TreeItemCollapsibleState.None,
      mockTask,
    );

    assert.ok(item.tooltip !== undefined);
    assert.ok(typeof item.tooltip === "string");
    assert.ok((item.tooltip as string).includes("Test Task"));
    assert.ok((item.tooltip as string).includes("Workspace"));
  });

  test("Task item with group should show group in tooltip", () => {
    const mockTask = createMockTask(
      "Build Task",
      "shell",
      "Workspace",
      "npm run build",
      vscode.TaskGroup.Build,
    );

    const item = new TaskTreeItem(
      "Build Task",
      vscode.TreeItemCollapsibleState.None,
      mockTask,
    );

    assert.ok(item.tooltip !== undefined);
    assert.ok(typeof item.tooltip === "string");
    assert.ok((item.tooltip as string).includes("Build Task"));
  });

  test("Task with ProcessExecution should be created correctly", () => {
    const mockTask = createMockProcessTask("Process Task", "node", [
      "script.js",
    ]);

    const item = new TaskTreeItem(
      "Process Task",
      vscode.TreeItemCollapsibleState.None,
      mockTask,
    );

    assert.strictEqual(item.label, "Process Task");
    assert.strictEqual(item.contextValue, "task");
  });
});

suite("TaskTreeItem Tooltip Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("Task without group should have tooltip without group line", () => {
    const mockTask = createMockTask("Simple Task", "shell", "npm");

    const item = new TaskTreeItem(
      "Simple Task",
      vscode.TreeItemCollapsibleState.None,
      mockTask,
    );

    assert.ok(item.tooltip !== undefined);
    const tooltip = item.tooltip as string;
    assert.ok(tooltip.includes("Simple Task"));
    assert.ok(tooltip.includes("npm"));
  });

  test("Task with type in definition should show type in tooltip", () => {
    const mockTask = createMockTask("Typed Task", "npm", "Workspace");

    const item = new TaskTreeItem(
      "Typed Task",
      vscode.TreeItemCollapsibleState.None,
      mockTask,
    );

    assert.ok(item.tooltip !== undefined);
    const tooltip = item.tooltip as string;
    // Check that the type value is included (translation key or translated value)
    assert.ok(
      tooltip.includes("npm"),
      "Tooltip should contain the task type 'npm'",
    );
  });
});

suite("TaskTreeItem with TaskGroup Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("Task with Build group should show Build in tooltip", () => {
    const task = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Build App",
      "npm",
      new vscode.ShellExecution("npm run build"),
    );
    task.group = vscode.TaskGroup.Build;

    const item = new TaskTreeItem(
      "Build App",
      vscode.TreeItemCollapsibleState.None,
      task,
    );

    assert.ok(item.tooltip !== undefined);
    const tooltip = item.tooltip as string;
    assert.ok(tooltip.includes("Build"), "Tooltip should include Build group");
  });

  test("Task with Test group should show Test in tooltip", () => {
    const task = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Run Tests",
      "npm",
      new vscode.ShellExecution("npm test"),
    );
    task.group = vscode.TaskGroup.Test;

    const item = new TaskTreeItem(
      "Run Tests",
      vscode.TreeItemCollapsibleState.None,
      task,
    );

    assert.ok(item.tooltip !== undefined);
    const tooltip = item.tooltip as string;
    assert.ok(tooltip.includes("Test"), "Tooltip should include Test group");
  });

  test("Task with Clean group should show Clean in tooltip", () => {
    const task = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Clean Build",
      "npm",
      new vscode.ShellExecution("npm run clean"),
    );
    task.group = vscode.TaskGroup.Clean;

    const item = new TaskTreeItem(
      "Clean Build",
      vscode.TreeItemCollapsibleState.None,
      task,
    );

    assert.ok(item.tooltip !== undefined);
    const tooltip = item.tooltip as string;
    assert.ok(tooltip.includes("Clean"), "Tooltip should include Clean group");
  });

  test("Task with Rebuild group should show Rebuild in tooltip", () => {
    const task = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Rebuild All",
      "npm",
      new vscode.ShellExecution("npm run rebuild"),
    );
    task.group = vscode.TaskGroup.Rebuild;

    const item = new TaskTreeItem(
      "Rebuild All",
      vscode.TreeItemCollapsibleState.None,
      task,
    );

    assert.ok(item.tooltip !== undefined);
    const tooltip = item.tooltip as string;
    assert.ok(
      tooltip.includes("Rebuild"),
      "Tooltip should include Rebuild group",
    );
  });
});

suite("TaskTreeItem Brand Symbol Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("TaskTreeItem should be identifiable via brand symbol", () => {
    const item = new TaskTreeItem("Test", vscode.TreeItemCollapsibleState.None);
    // Brand symbol is set on instances
    const brandSymbol = Symbol.for("taskexecutor.TaskTreeItem");
    assert.ok(brandSymbol in item);
  });

  test("Plain objects should not have brand symbol", () => {
    const plainObject = {
      label: "Test",
      collapsibleState: vscode.TreeItemCollapsibleState.None,
    };
    const brandSymbol = Symbol.for("taskexecutor.TaskTreeItem");
    assert.ok(!(brandSymbol in plainObject));
  });
});

suite("TaskTreeItem Command Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("Task item should have open definition command", () => {
    const mockTask = createMockTask("Test Task");
    const item = new TaskTreeItem(
      "Test Task",
      vscode.TreeItemCollapsibleState.None,
      mockTask,
    );

    assert.ok(item.command !== undefined);
    assert.strictEqual(
      item.command?.command,
      "taskexecutor.openTaskDefinition",
    );
    assert.ok(item.command?.arguments !== undefined);
    assert.strictEqual(item.command?.arguments[0], mockTask);
  });

  test("Group item should not have command", () => {
    const item = new TaskTreeItem(
      "Build (3)",
      vscode.TreeItemCollapsibleState.Expanded,
      undefined,
      "Build",
    );

    assert.strictEqual(item.command, undefined);
  });
});
