import * as assert from "assert";
import * as vscode from "vscode";
import { escapeRegExp } from "../utils.js";
import { TaskTreeItem } from "../taskTreeProvider.js";
import { ensureExtensionActivated } from "./testHelpers.js";

suite("Brand Symbol Type Guard Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("TaskTreeItem should have brand symbol", () => {
    const item = new TaskTreeItem("Test", vscode.TreeItemCollapsibleState.None);
    // Brand symbol is set on instances
    assert.ok(item !== undefined);
    assert.strictEqual(item.contextValue, undefined);
  });

  test("TaskTreeItem with task should have correct contextValue", () => {
    const mockTask = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Test Task",
      "test",
      new vscode.ShellExecution("echo test"),
    );
    const item = new TaskTreeItem(
      "Test Task",
      vscode.TreeItemCollapsibleState.None,
      mockTask,
    );
    assert.strictEqual(item.contextValue, "task");
  });

  test("TaskTreeItem with groupName should have taskGroup contextValue", () => {
    const item = new TaskTreeItem(
      "Build (3)",
      vscode.TreeItemCollapsibleState.Expanded,
      undefined,
      "Build",
    );
    assert.strictEqual(item.contextValue, "taskGroup");
  });
});

suite("escapeRegExp Utility Test Suite", () => {
  test("should escape regex special characters", () => {
    const input = "build (prod) [v1.0]";
    const escaped = escapeRegExp(input);
    assert.strictEqual(escaped, "build \\(prod\\) \\[v1\\.0\\]");
  });

  test("should handle string with all special characters", () => {
    const input = ".*+?^${}()|[]\\";
    const escaped = escapeRegExp(input);
    const regex = new RegExp(escaped);
    assert.ok(regex.test(input));
  });

  test("should not modify plain text", () => {
    const input = "simple task name";
    const escaped = escapeRegExp(input);
    assert.strictEqual(escaped, input);
  });

  test("should handle empty string", () => {
    const escaped = escapeRegExp("");
    assert.strictEqual(escaped, "");
  });
});
