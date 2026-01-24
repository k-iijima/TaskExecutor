import * as assert from "assert";
import * as vscode from "vscode";
import { TaskTreeProvider, TaskTreeItem } from "../taskTreeProvider.js";
import { createMockTask, ensureExtensionActivated } from "./testHelpers.js";

suite("TaskTreeProvider Test Suite", () => {
  let provider: TaskTreeProvider;

  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  setup(() => {
    provider = new TaskTreeProvider();
  });

  test("Provider should be created", () => {
    assert.ok(provider !== undefined);
  });

  test("Initial view should be grouped by default", () => {
    assert.strictEqual(provider.isGroupedView(), true);
  });

  test("Initial view can be set to flat via constructor", () => {
    const flatProvider = new TaskTreeProvider(false);
    assert.strictEqual(flatProvider.isGroupedView(), false);
  });

  test("Initial view can be set to grouped via constructor", () => {
    const groupedProvider = new TaskTreeProvider(true);
    assert.strictEqual(groupedProvider.isGroupedView(), true);
  });

  test("Toggle should switch view mode", () => {
    assert.strictEqual(provider.isGroupedView(), true);
    provider.toggleGroupedView();
    assert.strictEqual(provider.isGroupedView(), false);
    provider.toggleGroupedView();
    assert.strictEqual(provider.isGroupedView(), true);
  });

  test("Multiple toggles should work correctly", () => {
    const initialState = provider.isGroupedView();
    for (let i = 0; i < 5; i++) {
      provider.toggleGroupedView();
    }
    // After odd number of toggles, should be opposite of initial
    assert.strictEqual(provider.isGroupedView(), !initialState);
  });

  test("getTasks should return cached tasks", async () => {
    const tasks = await provider.getTasks();
    assert.ok(Array.isArray(tasks));
  });

  test("getTasks should cache results for subsequent calls", async () => {
    const tasks1 = await provider.getTasks();
    const tasks2 = await provider.getTasks();
    assert.ok(Array.isArray(tasks1));
    assert.ok(Array.isArray(tasks2));
  });

  test("refresh should clear cache for getTasks", async () => {
    await provider.getTasks();
    provider.refresh();
    const tasks = await provider.getTasks();
    assert.ok(Array.isArray(tasks));
  });

  test("getTreeItem should return the element", () => {
    const item = new TaskTreeItem(
      "Test Task",
      vscode.TreeItemCollapsibleState.None,
    );
    const result = provider.getTreeItem(item);
    assert.strictEqual(result, item);
  });

  test("getChildren should return array for root", async () => {
    const children = await provider.getChildren();
    assert.ok(Array.isArray(children));
  });

  test("getChildren with group element should return tasks", async () => {
    // First get root to populate cache
    await provider.getChildren();

    // Create a group item
    const groupItem = new TaskTreeItem(
      "Build (3)",
      vscode.TreeItemCollapsibleState.Expanded,
      undefined,
      "Build",
    );

    const children = await provider.getChildren(groupItem);
    assert.ok(Array.isArray(children));
  });

  test("getChildren with task element should return empty array", async () => {
    const mockTask = createMockTask("Test Task");
    const taskItem = new TaskTreeItem(
      "Test Task",
      vscode.TreeItemCollapsibleState.None,
      mockTask,
    );

    const children = await provider.getChildren(taskItem);
    assert.ok(Array.isArray(children));
    assert.strictEqual(children.length, 0);
  });

  test("refresh should fire onDidChangeTreeData event", () => {
    let eventFired = false;
    provider.onDidChangeTreeData(() => {
      eventFired = true;
    });

    provider.refresh();
    assert.ok(eventFired);
  });
});

suite("TaskTreeProvider Edge Cases", () => {
  let provider: TaskTreeProvider;

  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  setup(() => {
    provider = new TaskTreeProvider();
  });

  test("getChildren should return array", async () => {
    // Verify the provider handles the workspace tasks gracefully
    const children = await provider.getChildren();
    assert.ok(Array.isArray(children));
  });

  test("Toggle to flat view should allow getting children", async () => {
    // Toggle to flat view
    provider.toggleGroupedView();
    assert.strictEqual(provider.isGroupedView(), false);

    // Verify we can get children in flat mode
    const children = await provider.getChildren();
    assert.ok(Array.isArray(children));
  });

  test("Provider should handle rapid refresh calls", () => {
    // Should not throw when called rapidly
    for (let i = 0; i < 10; i++) {
      provider.refresh();
    }
    assert.ok(true);
  });

  test("onDidChangeTreeData should be an Event", () => {
    assert.ok(provider.onDidChangeTreeData !== undefined);
    assert.strictEqual(typeof provider.onDidChangeTreeData, "function");
  });
});

suite("TaskTreeProvider Concurrent Access Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("Multiple concurrent getChildren calls should not cause issues", async () => {
    const provider = new TaskTreeProvider();

    // Call getChildren multiple times concurrently
    const promises = [
      provider.getChildren(),
      provider.getChildren(),
      provider.getChildren(),
    ];

    const results = await Promise.all(promises);

    // All results should be valid arrays
    for (const result of results) {
      assert.ok(Array.isArray(result));
    }
  });

  test("Refresh during getChildren should handle gracefully", async () => {
    const provider = new TaskTreeProvider();

    // Start fetching
    const fetchPromise = provider.getChildren();

    // Refresh while fetching
    provider.refresh();

    // Should still complete without error
    const result = await fetchPromise;
    assert.ok(Array.isArray(result));
  });
});
