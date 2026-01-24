import * as assert from "assert";
import * as vscode from "vscode";
import { ViewCache } from "../ViewCache.js";
import { TaskGrouper } from "../TaskGrouper.js";
import { TaskTreeItem } from "../taskTreeProvider.js";
import { createMockTask, ensureExtensionActivated } from "./testHelpers.js";

suite("ViewCache Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  const createFlatItem = (task: vscode.Task): TaskTreeItem =>
    new TaskTreeItem(task.name, vscode.TreeItemCollapsibleState.None, task);

  test("getSortedTasks should cache and return sorted items", () => {
    const viewCache = new ViewCache();
    const tasks = [
      createMockTask("zebra", "shell"),
      createMockTask("alpha", "shell"),
      createMockTask("middle", "shell"),
    ];

    const result1 = viewCache.getSortedTasks(tasks, createFlatItem);
    const result2 = viewCache.getSortedTasks(tasks, createFlatItem);

    assert.strictEqual(result1.length, 3);
    assert.strictEqual(result1[0]?.label, "alpha");
    assert.strictEqual(result1[1]?.label, "middle");
    assert.strictEqual(result1[2]?.label, "zebra");
    // Should return same cached instance
    assert.strictEqual(result1, result2);
  });

  test("getSortedTasks should return new items after invalidate", () => {
    const viewCache = new ViewCache();
    const tasks = [createMockTask("task1", "shell")];

    const result1 = viewCache.getSortedTasks(tasks, createFlatItem);
    viewCache.invalidate();
    const result2 = viewCache.getSortedTasks(tasks, createFlatItem);

    assert.notStrictEqual(result1, result2);
  });

  test("getGroupedResult should cache grouped result", () => {
    const viewCache = new ViewCache();
    const grouper = new TaskGrouper();
    const tasks = [
      createMockTask(
        "build-task",
        "shell",
        "Workspace",
        undefined,
        vscode.TaskGroup.Build,
      ),
      createMockTask(
        "test-task",
        "shell",
        "Workspace",
        undefined,
        vscode.TaskGroup.Test,
      ),
    ];

    const result1 = viewCache.getGroupedResult(tasks, grouper);
    const result2 = viewCache.getGroupedResult(tasks, grouper);

    assert.strictEqual(result1, result2);
    assert.ok(result1.groups.has("Build"));
    assert.ok(result1.groups.has("Test"));
  });

  test("getSortedGroupTasks should cache per group", () => {
    const viewCache = new ViewCache();
    const grouper = new TaskGrouper();
    const tasks = [
      createMockTask(
        "build1",
        "shell",
        "Workspace",
        undefined,
        vscode.TaskGroup.Build,
      ),
      createMockTask(
        "build2",
        "shell",
        "Workspace",
        undefined,
        vscode.TaskGroup.Build,
      ),
      createMockTask(
        "test1",
        "shell",
        "Workspace",
        undefined,
        vscode.TaskGroup.Test,
      ),
    ];

    const groupedResult = viewCache.getGroupedResult(tasks, grouper);
    const buildItems1 = viewCache.getSortedGroupTasks(
      "Build",
      groupedResult,
      createFlatItem,
    );
    const buildItems2 = viewCache.getSortedGroupTasks(
      "Build",
      groupedResult,
      createFlatItem,
    );
    const testItems = viewCache.getSortedGroupTasks(
      "Test",
      groupedResult,
      createFlatItem,
    );

    assert.strictEqual(buildItems1, buildItems2);
    assert.strictEqual(buildItems1.length, 2);
    assert.strictEqual(testItems.length, 1);
  });

  test("getSortedGroupTasks should return empty for unknown group", () => {
    const viewCache = new ViewCache();
    const grouper = new TaskGrouper();
    const tasks = [
      createMockTask(
        "build1",
        "shell",
        "Workspace",
        undefined,
        vscode.TaskGroup.Build,
      ),
    ];

    const groupedResult = viewCache.getGroupedResult(tasks, grouper);
    const unknownItems = viewCache.getSortedGroupTasks(
      "Unknown",
      groupedResult,
      createFlatItem,
    );

    assert.strictEqual(unknownItems.length, 0);
  });

  test("hasCache should return false initially", () => {
    const viewCache = new ViewCache();
    assert.strictEqual(viewCache.hasCache(), false);
  });

  test("hasCache should return true after caching", () => {
    const viewCache = new ViewCache();
    const tasks = [createMockTask("task1", "shell")];

    viewCache.getSortedTasks(tasks, createFlatItem);
    assert.strictEqual(viewCache.hasCache(), true);
  });

  test("hasCache should return false after invalidate", () => {
    const viewCache = new ViewCache();
    const tasks = [createMockTask("task1", "shell")];

    viewCache.getSortedTasks(tasks, createFlatItem);
    viewCache.invalidate();
    assert.strictEqual(viewCache.hasCache(), false);
  });

  test("invalidate should clear all caches", () => {
    const viewCache = new ViewCache();
    const grouper = new TaskGrouper();
    const tasks = [
      createMockTask(
        "build1",
        "shell",
        "Workspace",
        undefined,
        vscode.TaskGroup.Build,
      ),
    ];

    // Populate all caches
    viewCache.getSortedTasks(tasks, createFlatItem);
    const groupedResult = viewCache.getGroupedResult(tasks, grouper);
    viewCache.getSortedGroupTasks("Build", groupedResult, createFlatItem);

    // Verify caches exist
    assert.strictEqual(viewCache.hasCache(), true);

    // Invalidate
    viewCache.invalidate();

    // All caches should be cleared
    assert.strictEqual(viewCache.hasCache(), false);
  });
});
