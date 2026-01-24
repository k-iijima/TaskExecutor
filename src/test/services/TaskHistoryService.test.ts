import * as assert from "assert";
import * as vscode from "vscode";
import {
  TaskHistoryService,
  matchesTaskIdentifier,
  type TaskIdentifier,
} from "../../services/TaskHistoryService.js";

/**
 * Create a mock ExtensionContext for testing
 */
function createMockContext(): vscode.ExtensionContext {
  const storage = new Map<string, unknown>();

  return {
    workspaceState: {
      get: <T>(key: string): T | undefined => storage.get(key) as T | undefined,
      update: async (key: string, value: unknown): Promise<void> => {
        storage.set(key, value);
      },
      keys: () => Array.from(storage.keys()),
    },
    globalState: {
      get: <T>(key: string): T | undefined => storage.get(key) as T | undefined,
      update: async (key: string, value: unknown): Promise<void> => {
        storage.set(key, value);
      },
      keys: () => Array.from(storage.keys()),
      setKeysForSync: () => {},
    },
    subscriptions: [],
    extensionPath: "",
    extensionUri: vscode.Uri.file(""),
    environmentVariableCollection:
      {} as vscode.GlobalEnvironmentVariableCollection,
    storagePath: undefined,
    storageUri: undefined,
    globalStoragePath: "",
    globalStorageUri: vscode.Uri.file(""),
    logPath: "",
    logUri: vscode.Uri.file(""),
    extensionMode: vscode.ExtensionMode.Test,
    extension: {} as vscode.Extension<unknown>,
    asAbsolutePath: (relativePath: string) => relativePath,
    secrets: {} as vscode.SecretStorage,
    languageModelAccessInformation: {} as vscode.LanguageModelAccessInformation,
  };
}

/**
 * Create a mock Task for testing
 */
function createMockTask(
  name: string,
  source: string = "Workspace",
  workspaceFolder?: vscode.WorkspaceFolder,
): vscode.Task {
  const task = new vscode.Task(
    { type: "shell" },
    workspaceFolder ?? vscode.TaskScope.Workspace,
    name,
    source,
    new vscode.ShellExecution("echo test"),
  );
  return task;
}

suite("TaskHistoryService Test Suite", () => {
  let context: vscode.ExtensionContext;
  let service: TaskHistoryService;

  setup(() => {
    context = createMockContext();
    service = new TaskHistoryService(context);
  });

  teardown(() => {
    service.dispose();
  });

  suite("Favorites", () => {
    test("isFavorite should return false for non-favorite task", () => {
      const task = createMockTask("test-task");
      assert.strictEqual(service.isFavorite(task), false);
    });

    test("toggleFavorite should add task to favorites", async () => {
      const task = createMockTask("test-task");

      await service.toggleFavorite(task);

      assert.strictEqual(service.isFavorite(task), true);
    });

    test("toggleFavorite should remove task from favorites when called twice", async () => {
      const task = createMockTask("test-task");

      await service.toggleFavorite(task);
      await service.toggleFavorite(task);

      assert.strictEqual(service.isFavorite(task), false);
    });

    test("getFavorites should return empty array initially", () => {
      const favorites = service.getFavorites();
      assert.deepStrictEqual(favorites, []);
    });

    test("getFavorites should return favorites after adding", async () => {
      const task = createMockTask("test-task", "TestSource");

      await service.toggleFavorite(task);

      const favorites = service.getFavorites();
      assert.strictEqual(favorites.length, 1);
      assert.strictEqual(favorites[0]?.name, "test-task");
      assert.strictEqual(favorites[0]?.source, "TestSource");
    });

    test("onDidChangeFavorites should fire when favorite is toggled", async () => {
      const task = createMockTask("test-task");
      let eventFired = false;

      const disposable = service.onDidChangeFavorites(() => {
        eventFired = true;
      });

      await service.toggleFavorite(task);

      assert.strictEqual(eventFired, true);
      disposable.dispose();
    });
  });

  suite("Recent Tasks", () => {
    test("getRecentTasks should return empty array initially", () => {
      const recent = service.getRecentTasks();
      assert.deepStrictEqual(recent, []);
    });

    test("recordRecentTask should add task to recent list", async () => {
      const task = createMockTask("test-task", "TestSource");

      await service.recordRecentTask(task);

      const recent = service.getRecentTasks();
      assert.strictEqual(recent.length, 1);
      assert.strictEqual(recent[0]?.name, "test-task");
    });

    test("recordRecentTask should move existing task to front", async () => {
      const task1 = createMockTask("task-1", "Source");
      const task2 = createMockTask("task-2", "Source");

      await service.recordRecentTask(task1);
      await service.recordRecentTask(task2);
      await service.recordRecentTask(task1); // Move task1 to front

      const recent = service.getRecentTasks();
      assert.strictEqual(recent.length, 2);
      assert.strictEqual(recent[0]?.name, "task-1");
      assert.strictEqual(recent[1]?.name, "task-2");
    });

    test("recordRecentTask should limit to 10 tasks", async () => {
      // Add 12 tasks
      for (let i = 0; i < 12; i++) {
        const task = createMockTask(`task-${i}`, "Source");
        await service.recordRecentTask(task);
      }

      const recent = service.getRecentTasks();
      assert.strictEqual(recent.length, 10);
      // Most recent should be first
      assert.strictEqual(recent[0]?.name, "task-11");
    });

    test("clearRecentTasks should remove all recent tasks", async () => {
      const task = createMockTask("test-task");
      await service.recordRecentTask(task);

      await service.clearRecentTasks();

      const recent = service.getRecentTasks();
      assert.deepStrictEqual(recent, []);
    });

    test("onDidChangeRecent should fire when recent task is recorded", async () => {
      const task = createMockTask("test-task");
      let eventFired = false;

      const disposable = service.onDidChangeRecent(() => {
        eventFired = true;
      });

      await service.recordRecentTask(task);

      assert.strictEqual(eventFired, true);
      disposable.dispose();
    });

    test("onDidChangeRecent should fire when recent tasks are cleared", async () => {
      let eventCount = 0;

      const disposable = service.onDidChangeRecent(() => {
        eventCount++;
      });

      await service.clearRecentTasks();

      assert.strictEqual(eventCount, 1);
      disposable.dispose();
    });
  });

  suite("Dispose", () => {
    test("dispose should be callable without error", () => {
      assert.doesNotThrow(() => {
        service.dispose();
      });
    });

    test("dispose can be called multiple times", () => {
      assert.doesNotThrow(() => {
        service.dispose();
        service.dispose();
      });
    });
  });
});

suite("matchesTaskIdentifier Test Suite", () => {
  test("should match task with same name and source", () => {
    const task = createMockTask("test-task", "TestSource");
    const identifier: TaskIdentifier = {
      name: "test-task",
      source: "TestSource",
    };

    assert.strictEqual(matchesTaskIdentifier(task, identifier), true);
  });

  test("should not match task with different name", () => {
    const task = createMockTask("test-task", "TestSource");
    const identifier: TaskIdentifier = {
      name: "other-task",
      source: "TestSource",
    };

    assert.strictEqual(matchesTaskIdentifier(task, identifier), false);
  });

  test("should not match task with different source", () => {
    const task = createMockTask("test-task", "TestSource");
    const identifier: TaskIdentifier = {
      name: "test-task",
      source: "OtherSource",
    };

    assert.strictEqual(matchesTaskIdentifier(task, identifier), false);
  });
});
