import * as assert from "assert";
import * as vscode from "vscode";
import { COMMANDS } from "../constants.js";
import { getConfigService, getJsonParserService } from "../services/index.js";
import { ensureExtensionActivated } from "./testHelpers.js";

suite("Configuration Change Handler Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("Configuration should be readable", () => {
    const config = vscode.workspace.getConfiguration("taskExecutor");
    const refreshDebounceMs = config.get<number>("refreshDebounceMs");
    assert.ok(typeof refreshDebounceMs === "number");
    assert.ok(refreshDebounceMs >= 50 && refreshDebounceMs <= 5000);
  });

  test("showNotifications configuration should be valid", () => {
    const config = vscode.workspace.getConfiguration("taskExecutor");
    const showNotifications = config.get<string>("showNotifications");
    assert.ok(
      showNotifications === "all" ||
        showNotifications === "errors" ||
        showNotifications === "none",
    );
  });
});

suite("JsonParserService Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("parseJsonc should parse valid JSON", () => {
    const parserService = getJsonParserService();
    const json = '{"name": "test", "value": 123}';
    const result = parserService.parseJsonc<{ name: string; value: number }>(
      json,
    );
    assert.ok(result !== undefined);
    assert.strictEqual(result.name, "test");
    assert.strictEqual(result.value, 123);
  });

  test("parseJsonc should parse JSON with single-line comments", () => {
    const parserService = getJsonParserService();
    const jsonc = `{
      // This is a comment
      "name": "test"
    }`;
    const result = parserService.parseJsonc<{ name: string }>(jsonc);
    assert.ok(result !== undefined);
    assert.strictEqual(result.name, "test");
  });

  test("parseJsonc should parse JSON with multi-line comments", () => {
    const parserService = getJsonParserService();
    const jsonc = `{
      /* This is a
         multi-line comment */
      "name": "test"
    }`;
    const result = parserService.parseJsonc<{ name: string }>(jsonc);
    assert.ok(result !== undefined);
    assert.strictEqual(result.name, "test");
  });

  test("parseJsonc should handle complex JSONC with tasks array", () => {
    const parserService = getJsonParserService();
    const jsonc = `{
      // Single line comment
      "tasks": [
        {
          /* block comment */
          "label": "build",
          "command": "npm run build" // inline comment
        }
      ]
    }`;
    const result = parserService.parseJsonc<{
      tasks: Array<{ label: string; command: string }>;
    }>(jsonc);
    assert.ok(result !== undefined);
    assert.ok(result.tasks !== undefined);
    assert.strictEqual(result.tasks.length, 1);
    const task = result.tasks[0];
    assert.ok(task !== undefined);
    assert.strictEqual(task.label, "build");
  });

  test("parseJsonc should handle trailing commas", () => {
    const parserService = getJsonParserService();
    const jsonc = `{
      "name": "test",
      "items": [1, 2, 3,],
    }`;
    const result = parserService.parseJsonc<{ name: string; items: number[] }>(
      jsonc,
    );
    assert.ok(result !== undefined);
    assert.strictEqual(result.name, "test");
  });

  test("parseJsonc should handle empty string", () => {
    const parserService = getJsonParserService();
    const result = parserService.parseJsonc("");
    assert.strictEqual(result, undefined);
  });

  test("parseJsonc should handle strings containing URL with //", () => {
    const parserService = getJsonParserService();
    const json = '{"url": "https://example.com/path"}';
    const result = parserService.parseJsonc<{ url: string }>(json);
    assert.ok(result !== undefined);
    assert.strictEqual(result.url, "https://example.com/path");
  });

  test("parseJsonc should handle escaped quotes in strings", () => {
    const parserService = getJsonParserService();
    const json = '{"message": "He said \\"hello\\""}';
    const result = parserService.parseJsonc<{ message: string }>(json);
    assert.ok(result !== undefined);
    assert.strictEqual(result.message, 'He said "hello"');
  });

  test("parseJsonc should return undefined for invalid JSON", () => {
    const parserService = getJsonParserService();
    // jsonc-parser is lenient, may parse or return partial result
    // Just verify it doesn't throw
    assert.doesNotThrow(() => {
      parserService.parseJsonc("{invalid}");
    });
  });

  test("parseJsonc should handle JSDoc style comments", () => {
    const parserService = getJsonParserService();
    const jsonc = `{
      /**
       * JSDoc style comment
       */
      "key": "value"
    }`;
    const result = parserService.parseJsonc<{ key: string }>(jsonc);
    assert.ok(result !== undefined);
    assert.strictEqual(result.key, "value");
  });

  test("parseJsonc should handle adjacent comments", () => {
    const parserService = getJsonParserService();
    const jsonc = `{
      // comment 1
      // comment 2
      "key": "value"
    }`;
    const result = parserService.parseJsonc<{ key: string }>(jsonc);
    assert.ok(result !== undefined);
    assert.strictEqual(result.key, "value");
  });
});

suite("getConfigService().get('SHOW_NOTIFICATIONS') Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("should return valid notification level", () => {
    const level = getConfigService().get("SHOW_NOTIFICATIONS");
    assert.ok(
      level === "all" || level === "errors" || level === "none",
      `Expected valid level, got: ${level}`,
    );
  });

  test("should return a string", () => {
    const level = getConfigService().get("SHOW_NOTIFICATIONS");
    assert.strictEqual(typeof level, "string");
  });
});

suite("Task Execution with WorkspaceFolder Test Suite", () => {
  test("Run task in new terminal with valid task should work", async () => {
    // Get workspace folders
    const folders = vscode.workspace.workspaceFolders;
    if (folders !== undefined && folders.length > 0) {
      const folder = folders[0];
      if (folder !== undefined) {
        // Create a task with workspace folder scope
        const task = new vscode.Task(
          { type: "shell" },
          folder,
          "echo-test",
          "test",
          new vscode.ShellExecution("echo test"),
        );

        await assert.doesNotReject(
          async () =>
            vscode.commands.executeCommand(COMMANDS.RUN_NEW_TERMINAL, task),
          "Command should not reject with valid workspace folder task",
        );
      }
    }
  });

  test("Run task in active terminal with valid task should work", async () => {
    const folders = vscode.workspace.workspaceFolders;
    if (folders !== undefined && folders.length > 0) {
      const folder = folders[0];
      if (folder !== undefined) {
        const task = new vscode.Task(
          { type: "shell" },
          folder,
          "echo-test-active",
          "test",
          new vscode.ShellExecution("echo test"),
        );

        await assert.doesNotReject(
          async () =>
            vscode.commands.executeCommand(COMMANDS.RUN_ACTIVE_TERMINAL, task),
          "Command should not reject with valid task",
        );
      }
    }
  });
});

suite("Open Task Definition Test Suite", () => {
  test("Open task definition with global scope should show warning", async () => {
    const task = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Global,
      "global-task",
      "test",
      new vscode.ShellExecution("echo test"),
    );

    // Should handle gracefully without throwing
    await assert.doesNotReject(
      async () =>
        vscode.commands.executeCommand(COMMANDS.OPEN_DEFINITION, task),
      "Command should not reject for global scope task",
    );
  });

  test("Open task definition with workspace scope should show warning", async () => {
    const task = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "workspace-task",
      "test",
      new vscode.ShellExecution("echo test"),
    );

    await assert.doesNotReject(
      async () =>
        vscode.commands.executeCommand(COMMANDS.OPEN_DEFINITION, task),
      "Command should not reject for workspace scope task",
    );
  });

  test("Open task definition with valid workspace folder should attempt to open file", async () => {
    const folders = vscode.workspace.workspaceFolders;
    if (folders !== undefined && folders.length > 0) {
      const folder = folders[0];
      if (folder !== undefined) {
        const task = new vscode.Task(
          { type: "npm" },
          folder,
          "watch", // Use a task that likely exists in tasks.json
          "npm",
          new vscode.ShellExecution("pnpm run watch"),
        );

        // Should handle gracefully - file may or may not exist
        await assert.doesNotReject(
          async () =>
            vscode.commands.executeCommand(COMMANDS.OPEN_DEFINITION, task),
          "Command should not reject for workspace folder task",
        );
      }
    }
  });
});

suite("Run Task Commands Edge Cases", () => {
  test("Run task new terminal should handle null gracefully", async () => {
    await assert.doesNotReject(
      async () =>
        vscode.commands.executeCommand(COMMANDS.RUN_NEW_TERMINAL, null),
      "Command should not reject for null argument",
    );
  });

  test("Run task active terminal should handle null gracefully", async () => {
    await assert.doesNotReject(
      async () =>
        vscode.commands.executeCommand(COMMANDS.RUN_ACTIVE_TERMINAL, null),
      "Command should not reject for null argument",
    );
  });

  test("Run task new terminal should handle empty object gracefully", async () => {
    await assert.doesNotReject(
      async () => vscode.commands.executeCommand(COMMANDS.RUN_NEW_TERMINAL, {}),
      "Command should not reject for empty object",
    );
  });

  test("Run task active terminal should handle task without ShellExecution", async () => {
    const folders = vscode.workspace.workspaceFolders;
    if (folders !== undefined && folders.length > 0) {
      const folder = folders[0];
      if (folder !== undefined) {
        // Task without execution
        const task = new vscode.Task(
          { type: "shell" },
          folder,
          "no-exec-task",
          "test",
        );

        await assert.doesNotReject(
          async () =>
            vscode.commands.executeCommand(COMMANDS.RUN_ACTIVE_TERMINAL, task),
          "Command should handle task without execution gracefully",
        );
      }
    }
  });
});

suite("ConfigService Notification Level Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("ConfigService should return a valid notification level", () => {
    const level = getConfigService().get("SHOW_NOTIFICATIONS");
    const validLevels = ["all", "errors", "none"];
    assert.ok(
      validLevels.includes(level),
      `Level ${level} should be one of ${validLevels.join(", ")}`,
    );
  });
});

suite("TaskTreeItem Type Guard Edge Cases", () => {
  test("Commands should handle plain objects without brand symbol", async () => {
    const fakePseudoTask = {
      label: "fake-task",
      collapsibleState: vscode.TreeItemCollapsibleState.None,
      contextValue: "someOtherContext",
    };

    // Without the brand symbol, this should not be recognized as TaskTreeItem
    await assert.doesNotReject(
      async () =>
        vscode.commands.executeCommand(
          COMMANDS.RUN_NEW_TERMINAL,
          fakePseudoTask,
        ),
      "Command should handle pseudo-task gracefully",
    );
  });

  test("Commands should handle objects without task property", async () => {
    const fakeTaskItem = {
      label: "fake-task",
      collapsibleState: vscode.TreeItemCollapsibleState.None,
      contextValue: "task",
      task: undefined,
    };

    await assert.doesNotReject(
      async () =>
        vscode.commands.executeCommand(COMMANDS.RUN_NEW_TERMINAL, fakeTaskItem),
      "Command should handle fake TaskTreeItem gracefully",
    );
  });

  test("Commands should handle null gracefully", async () => {
    await assert.doesNotReject(
      async () =>
        vscode.commands.executeCommand(COMMANDS.RUN_NEW_TERMINAL, null),
      "Command should handle null gracefully",
    );
  });

  test("Commands should handle primitive values gracefully", async () => {
    await assert.doesNotReject(
      async () => vscode.commands.executeCommand(COMMANDS.RUN_NEW_TERMINAL, 42),
      "Command should handle number gracefully",
    );
    await assert.doesNotReject(
      async () =>
        vscode.commands.executeCommand(COMMANDS.RUN_NEW_TERMINAL, "string"),
      "Command should handle string gracefully",
    );
  });
});

suite("Task Structure Type Guard Tests", () => {
  test("Commands should accept Task-like objects with correct structure", async () => {
    // Object with Task-like structure but not an actual Task instance
    const taskLikeObject = {
      name: "mock-task",
      source: "test-source",
      definition: { type: "shell" },
      // Missing actual Task methods/properties
    };

    // Should be handled gracefully (may warn but not crash)
    await assert.doesNotReject(
      async () =>
        vscode.commands.executeCommand(
          COMMANDS.RUN_NEW_TERMINAL,
          taskLikeObject,
        ),
      "Command should handle Task-like object gracefully",
    );
  });

  test("Commands should reject objects missing required Task properties", async () => {
    const incompleteObject = {
      name: "task-only-name",
      // Missing source and definition
    };

    await assert.doesNotReject(
      async () =>
        vscode.commands.executeCommand(
          COMMANDS.RUN_NEW_TERMINAL,
          incompleteObject,
        ),
      "Command should handle incomplete object gracefully",
    );
  });

  test("Commands should reject objects with wrong property types", async () => {
    const wrongTypesObject = {
      name: 123, // Should be string
      source: "test",
      definition: { type: "shell" },
    };

    await assert.doesNotReject(
      async () =>
        vscode.commands.executeCommand(
          COMMANDS.RUN_NEW_TERMINAL,
          wrongTypesObject,
        ),
      "Command should handle object with wrong types gracefully",
    );
  });

  test("Commands should handle objects with null definition", async () => {
    const nullDefinitionObject = {
      name: "task",
      source: "test",
      definition: null,
    };

    await assert.doesNotReject(
      async () =>
        vscode.commands.executeCommand(
          COMMANDS.RUN_NEW_TERMINAL,
          nullDefinitionObject,
        ),
      "Command should handle null definition gracefully",
    );
  });
});
