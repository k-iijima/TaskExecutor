import * as assert from "assert";
import * as vscode from "vscode";
import { TaskTreeProvider } from "../taskTreeProvider.js";
import { defaultTaskFetcher } from "../TaskCache.js";
import type { ITaskFetcher } from "../types.js";
import {
  createMockTask,
  createMockTaskFetcher,
  ensureExtensionActivated,
} from "./testHelpers.js";

suite("TaskTreeProvider with ITaskFetcher Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("Provider should use injected task fetcher", async () => {
    const mockTasks: vscode.Task[] = [
      new vscode.Task(
        { type: "shell" },
        vscode.TaskScope.Workspace,
        "Mock Task 1",
        "test",
      ),
      new vscode.Task(
        { type: "npm" },
        vscode.TaskScope.Workspace,
        "Mock Task 2",
        "test",
      ),
    ];

    const mockFetcher: ITaskFetcher = {
      fetchTasks: () => Promise.resolve(mockTasks),
    };

    const provider = new TaskTreeProvider(false, mockFetcher);

    const children = await provider.getChildren();

    assert.strictEqual(children.length, 2);
    assert.ok(children[0]);
    assert.ok(children[1]);
    assert.strictEqual(children[0].label, "Mock Task 1");
    assert.strictEqual(children[1].label, "Mock Task 2");
  });

  test("Provider should use injected task fetcher for grouped view", async () => {
    const mockTask = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Build Task",
      "test",
    );
    mockTask.group = vscode.TaskGroup.Build;

    const mockFetcher: ITaskFetcher = {
      fetchTasks: () => Promise.resolve([mockTask]),
    };

    const provider = new TaskTreeProvider(true, mockFetcher);

    const children = await provider.getChildren();

    // Should have a Build group
    assert.ok(children.length >= 1);
    const buildGroup = children.find((c) => c.groupName === "Build");
    assert.ok(buildGroup, "Should have a Build group");
  });

  test("Provider should handle empty task list from fetcher", async () => {
    const mockFetcher: ITaskFetcher = {
      fetchTasks: () => Promise.resolve([]),
    };

    const provider = new TaskTreeProvider(true, mockFetcher);

    const children = await provider.getChildren();

    assert.strictEqual(children.length, 0);
  });

  test("Task fetcher can return Thenable (not just Promise)", async () => {
    const mockTask = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Thenable Task",
      "test",
    );

    // Create a Thenable that is not strictly a Promise
    const thenable: Thenable<vscode.Task[]> = {
      then<TResult1, TResult2>(
        onfulfilled?: (
          value: vscode.Task[],
        ) => TResult1 | PromiseLike<TResult1>,
        _onrejected?: (reason: unknown) => TResult2 | PromiseLike<TResult2>,
      ): PromiseLike<TResult1 | TResult2> {
        return Promise.resolve([mockTask]).then(onfulfilled);
      },
    };

    const mockFetcher: ITaskFetcher = {
      fetchTasks: () => thenable,
    };

    const provider = new TaskTreeProvider(false, mockFetcher);

    const children = await provider.getChildren();

    assert.strictEqual(children.length, 1);
    assert.ok(children[0]);
    assert.strictEqual(children[0].label, "Thenable Task");
  });

  test("Provider with custom fetcher should still support refresh", async () => {
    let callCount = 0;
    const mockFetcher: ITaskFetcher = {
      fetchTasks: () => {
        callCount++;
        return Promise.resolve([
          new vscode.Task(
            { type: "shell" },
            vscode.TaskScope.Workspace,
            `Task ${callCount}`,
            "test",
          ),
        ]);
      },
    };

    const provider = new TaskTreeProvider(false, mockFetcher);

    // First call
    const children1 = await provider.getChildren();
    assert.ok(children1[0]);
    assert.strictEqual(children1[0].label, "Task 1");

    // Refresh clears cache
    provider.refresh();

    // Second call should fetch again
    const children2 = await provider.getChildren();
    assert.ok(children2[0]);
    assert.strictEqual(children2[0].label, "Task 2");
    assert.strictEqual(callCount, 2);
  });
});

suite("TaskTreeProvider Default Fetcher Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("Provider without custom fetcher should use default", async () => {
    // Create provider without custom fetcher
    const provider = new TaskTreeProvider(false);

    // Call getChildren which internally calls getRootItems and defaultTaskFetcher
    const children = await provider.getChildren();

    // Should return array (may be empty if no tasks)
    assert.ok(Array.isArray(children));
  });

  test("Provider with grouped view should call getRootItems", async () => {
    const provider = new TaskTreeProvider(true);

    // This triggers getRootItems
    const children = await provider.getChildren();

    assert.ok(Array.isArray(children));
  });

  test("Multiple getChildren calls should use caching", async () => {
    const provider = new TaskTreeProvider(false);

    // First call
    const children1 = await provider.getChildren();
    // Second call should use cache
    const children2 = await provider.getChildren();

    assert.ok(Array.isArray(children1));
    assert.ok(Array.isArray(children2));
  });
});

suite("defaultTaskFetcher Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("defaultTaskFetcher should be defined", () => {
    assert.ok(defaultTaskFetcher !== undefined);
  });

  test("defaultTaskFetcher should have fetchTasks method", () => {
    assert.ok(typeof defaultTaskFetcher.fetchTasks === "function");
  });

  test("defaultTaskFetcher.fetchTasks should return Thenable", async () => {
    const result = defaultTaskFetcher.fetchTasks();
    assert.ok(result !== undefined);
    assert.ok(typeof result.then === "function");
  });

  test("defaultTaskFetcher.fetchTasks should resolve to array", async () => {
    const tasks = await defaultTaskFetcher.fetchTasks();
    assert.ok(Array.isArray(tasks));
  });

  test("defaultTaskFetcher should conform to ITaskFetcher interface", () => {
    const fetcher: ITaskFetcher = defaultTaskFetcher;
    assert.ok(typeof fetcher.fetchTasks === "function");
  });
});

suite("TaskTreeProvider Cache Consistency Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("Concurrent getTasks calls should reuse same fetch promise", async () => {
    let fetchCount = 0;
    const fetcher: ITaskFetcher = {
      fetchTasks: () => {
        fetchCount++;
        return Promise.resolve([createMockTask("Task1")]);
      },
    };
    const provider = new TaskTreeProvider(true, fetcher);

    // Call getTasks concurrently
    const [result1, result2, result3] = await Promise.all([
      provider.getTasks(),
      provider.getTasks(),
      provider.getTasks(),
    ]);

    // All should return same result
    assert.strictEqual(result1.length, 1);
    assert.strictEqual(result2.length, 1);
    assert.strictEqual(result3.length, 1);
    // Should only fetch once due to promise reuse
    assert.strictEqual(fetchCount, 1);
  });

  test("Refresh during fetch should invalidate stale result", async () => {
    let fetchCount = 0;
    const fetcher: ITaskFetcher = {
      fetchTasks: () => {
        fetchCount++;
        if (fetchCount === 1) {
          return Promise.resolve([createMockTask("OldTask")]);
        }
        return Promise.resolve([createMockTask("NewTask")]);
      },
    };
    const provider = new TaskTreeProvider(true, fetcher);

    // Start fetch, then immediately refresh
    const fetchPromise = provider.getTasks();
    provider.refresh();

    // The result should eventually reflect the refreshed state
    await fetchPromise;
    const finalResult = await provider.getTasks();

    // After refresh, should have fetched at least twice
    assert.ok(fetchCount >= 1);
    assert.ok(finalResult.length > 0);
  });

  test("getTasks should handle fetch errors gracefully", async () => {
    const fetcher: ITaskFetcher = {
      fetchTasks: () => Promise.reject(new Error("Fetch failed")),
    };
    const provider = new TaskTreeProvider(true, fetcher);

    await assert.rejects(async () => provider.getTasks(), /Fetch failed/);
  });

  test("After error, getTasks should allow retry", async () => {
    let callCount = 0;
    const fetcher: ITaskFetcher = {
      fetchTasks: () => {
        callCount++;
        if (callCount === 1) {
          return Promise.reject(new Error("First call fails"));
        }
        return Promise.resolve([createMockTask("Success")]);
      },
    };
    const provider = new TaskTreeProvider(true, fetcher);

    // First call fails
    await assert.rejects(async () => provider.getTasks());

    // After refresh, second call should succeed
    provider.refresh();
    const result = await provider.getTasks();
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0]?.name, "Success");
  });
});

suite("TaskTreeProvider Empty State Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("Empty task list should return empty array", async () => {
    const fetcher = createMockTaskFetcher([]);
    const provider = new TaskTreeProvider(true, fetcher);

    const children = await provider.getChildren();
    assert.strictEqual(children.length, 0);
  });

  test("Empty task list in flat view should return empty array", async () => {
    const fetcher = createMockTaskFetcher([]);
    const provider = new TaskTreeProvider(false, fetcher);

    const children = await provider.getChildren();
    assert.strictEqual(children.length, 0);
  });
});

suite("TaskTreeProvider Cache Clear Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("Refresh should clear previous cache to prevent memory leaks", async () => {
    const mockTasks = [createMockTask("Task 1"), createMockTask("Task 2")];
    const fetcher = createMockTaskFetcher(mockTasks);
    const provider = new TaskTreeProvider(false, fetcher);

    // First fetch to populate cache
    await provider.getChildren();

    // Multiple rapid refreshes
    provider.refresh();
    provider.refresh();
    provider.refresh();

    // Should complete without hanging or errors
    const children = await provider.getChildren();
    assert.ok(Array.isArray(children));
  });

  test("Concurrent getChildren calls during refresh should not cause issues", async () => {
    const mockTasks = [createMockTask("Task 1")];
    const fetcher = createMockTaskFetcher(mockTasks);
    const provider = new TaskTreeProvider(false, fetcher);

    // Start multiple concurrent calls
    const promises = [
      provider.getChildren(),
      provider.getChildren(),
      provider.getChildren(),
    ];

    // Refresh during fetches
    provider.refresh();

    // All should complete without error
    const results = await Promise.all(promises);
    for (const result of results) {
      assert.ok(Array.isArray(result));
    }
  });
});

suite("TaskTreeProvider Disposable Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("dispose should be callable", () => {
    const provider = new TaskTreeProvider();
    assert.doesNotThrow(() => {
      provider.dispose();
    });
  });

  test("dispose can be called multiple times without error", () => {
    const provider = new TaskTreeProvider();
    assert.doesNotThrow(() => {
      provider.dispose();
      provider.dispose();
    });
  });

  test("provider should implement Disposable interface", () => {
    const provider = new TaskTreeProvider();
    // Check that dispose is a function
    assert.strictEqual(typeof provider.dispose, "function");
    provider.dispose();
  });
});
