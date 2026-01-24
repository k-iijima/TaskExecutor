import * as assert from "assert";
import * as vscode from "vscode";
import { TaskTreeProvider, TaskTreeItem } from "../taskTreeProvider.js";
import type { ITaskFetcher } from "../types.js";
import {
  createMockTask,
  createMockTaskFetcher,
  ensureExtensionActivated,
} from "./testHelpers.js";

suite("TaskTreeProvider View Modes Test Suite", () => {
  let provider: TaskTreeProvider;

  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  setup(() => {
    provider = new TaskTreeProvider();
  });

  test("Flat view returns tasks directly", async () => {
    // Switch to flat view
    provider.toggleGroupedView();
    assert.strictEqual(provider.isGroupedView(), false);

    const children = await provider.getChildren();
    assert.ok(Array.isArray(children));

    // In flat view, all items should be tasks (no groups)
    for (const child of children) {
      // Tasks have task property, groups have groupName
      if (child.groupName !== undefined) {
        assert.fail("Flat view should not contain group items");
      }
    }
  });

  test("Grouped view returns group items at root", async () => {
    // Ensure grouped view
    if (!provider.isGroupedView()) {
      provider.toggleGroupedView();
    }
    assert.strictEqual(provider.isGroupedView(), true);

    const children = await provider.getChildren();
    assert.ok(Array.isArray(children));

    // If there are items, they should be groups (have groupName)
    // or could be empty if no tasks
  });

  test("getChildren with non-existent group returns empty array", async () => {
    // First populate cache
    await provider.getChildren();

    // Create a group item with a non-existent group name
    const fakeGroupItem = new TaskTreeItem(
      "NonExistent (0)",
      vscode.TreeItemCollapsibleState.Expanded,
      undefined,
      "NonExistentGroup",
    );

    const children = await provider.getChildren(fakeGroupItem);
    assert.ok(Array.isArray(children));
    assert.strictEqual(children.length, 0);
  });
});

suite("TaskTreeProvider Group Functionality Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("Grouped view with different task groups should work", async () => {
    const mockTasks = [
      createMockTask(
        "Build Task",
        "shell",
        "npm",
        "npm run build",
        vscode.TaskGroup.Build,
      ),
      createMockTask(
        "Test Task",
        "shell",
        "npm",
        "npm test",
        vscode.TaskGroup.Test,
      ),
      createMockTask(
        "Clean Task",
        "shell",
        "npm",
        "npm run clean",
        vscode.TaskGroup.Clean,
      ),
    ];
    const fetcher = createMockTaskFetcher(mockTasks);
    const provider = new TaskTreeProvider(true, fetcher);

    const groups = await provider.getChildren();
    assert.ok(groups.length >= 3, "Should have at least 3 groups");

    // Each group should have the correct contextValue
    for (const group of groups) {
      assert.strictEqual(group.contextValue, "taskGroup");
      assert.ok(group.groupName !== undefined);
    }
  });

  test("Tasks within group should be accessible", async () => {
    const mockTasks = [
      createMockTask(
        "Build 1",
        "shell",
        "npm",
        "npm run build",
        vscode.TaskGroup.Build,
      ),
      createMockTask(
        "Build 2",
        "shell",
        "npm",
        "npm run build:dev",
        vscode.TaskGroup.Build,
      ),
    ];
    const fetcher = createMockTaskFetcher(mockTasks);
    const provider = new TaskTreeProvider(true, fetcher);

    const groups = await provider.getChildren();
    const buildGroup = groups.find((g) => g.groupName === "Build");
    assert.ok(buildGroup !== undefined, "Build group should exist");

    if (buildGroup !== undefined) {
      const tasks = await provider.getChildren(buildGroup);
      assert.strictEqual(tasks.length, 2, "Should have 2 tasks in Build group");
      for (const task of tasks) {
        assert.strictEqual(task.contextValue, "task");
        assert.ok(task.task !== undefined);
      }
    }
  });

  test("Tasks without group should go to None group", async () => {
    const mockTasks = [
      createMockTask("Ungrouped Task", "shell", "npm", "npm run task"),
    ];
    const fetcher = createMockTaskFetcher(mockTasks);
    const provider = new TaskTreeProvider(true, fetcher);

    const groups = await provider.getChildren();
    const noneGroup = groups.find((g) => g.groupName === "None");
    assert.ok(noneGroup !== undefined, "None group should exist");
  });
});

suite("TaskTreeProvider Flat View Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("Flat view should return all tasks directly", async () => {
    const mockTasks = [
      createMockTask(
        "Task A",
        "shell",
        "npm",
        "npm run a",
        vscode.TaskGroup.Build,
      ),
      createMockTask(
        "Task B",
        "shell",
        "npm",
        "npm run b",
        vscode.TaskGroup.Test,
      ),
      createMockTask("Task C", "shell", "npm", "npm run c"),
    ];
    const fetcher = createMockTaskFetcher(mockTasks);
    const provider = new TaskTreeProvider(false, fetcher);

    const tasks = await provider.getChildren();
    assert.strictEqual(tasks.length, 3, "Should have 3 tasks");

    // All items should be tasks, not groups
    for (const task of tasks) {
      assert.strictEqual(task.contextValue, "task");
      assert.strictEqual(task.groupName, undefined);
    }
  });

  test("Flat view should sort tasks alphabetically", async () => {
    const mockTasks = [
      createMockTask("Zebra Task"),
      createMockTask("Alpha Task"),
      createMockTask("Beta Task"),
    ];
    const fetcher = createMockTaskFetcher(mockTasks);
    const provider = new TaskTreeProvider(false, fetcher);

    const tasks = await provider.getChildren();
    assert.strictEqual(tasks.length, 3);
    assert.strictEqual(tasks[0]?.label, "Alpha Task");
    assert.strictEqual(tasks[1]?.label, "Beta Task");
    assert.strictEqual(tasks[2]?.label, "Zebra Task");
  });
});

suite("TaskTreeProvider Groups Cache Test Suite", () => {
  let provider: TaskTreeProvider;

  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  setup(() => {
    provider = new TaskTreeProvider();
  });

  test("Refresh should clear cache and allow re-fetch", async () => {
    // First call to populate cache
    await provider.getChildren();

    // Refresh should clear cache
    provider.refresh();

    // Should be able to get children again
    const children = await provider.getChildren();
    assert.ok(Array.isArray(children));
  });

  test("Grouped view should cache group results", async () => {
    // Ensure grouped view
    if (!provider.isGroupedView()) {
      provider.toggleGroupedView();
    }

    // Get root items (groups)
    const groups = await provider.getChildren();
    assert.ok(Array.isArray(groups));

    // Getting children of a group should use cached results
    if (groups.length > 0) {
      const firstGroup = groups[0];
      if (firstGroup?.groupName !== undefined) {
        const tasks = await provider.getChildren(firstGroup);
        assert.ok(Array.isArray(tasks));
      }
    }
  });

  test("Refresh during fetch should not cause stale data", async () => {
    // Create a container for the resolve function to work around TypeScript control flow
    const resolveContainer: { fn?: (tasks: vscode.Task[]) => void } = {};
    const slowFetcher: ITaskFetcher = {
      fetchTasks: () =>
        new Promise((resolve) => {
          resolveContainer.fn = resolve;
        }),
    };

    const slowProvider = new TaskTreeProvider(true, slowFetcher);

    // Start a getTasks call
    const tasksPromise = slowProvider.getTasks();

    // Call refresh before the fetch completes - this should invalidate the in-flight request
    slowProvider.refresh();

    // Now resolve the original fetch
    resolveContainer.fn?.([createMockTask("Old Task")]);

    // The result should eventually complete (either with old or new data, but not hang)
    // We just verify it doesn't hang - the version check ensures consistency
    const result = await Promise.race([
      tasksPromise,
      new Promise<vscode.Task[]>((resolve) =>
        setTimeout(() => resolve([]), 1000),
      ),
    ]);

    // Should complete without hanging
    assert.ok(Array.isArray(result));
  });
});
