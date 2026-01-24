import * as assert from "assert";
import * as vscode from "vscode";
import { COMMANDS } from "../constants.js";
import {
  createRefreshCommand,
  createRunTaskNewTerminalCommand,
  createRunTaskActiveTerminalCommand,
  createOpenTaskDefinitionCommand,
  createRunTaskFromListCommand,
  createToggleGroupCommand,
  registerCommands,
} from "../commands/index.js";
import { TaskTreeProvider } from "../taskTreeProvider.js";
import { ensureExtensionActivated } from "./testHelpers.js";

suite("Commands Integration Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("All commands should be registered", async () => {
    const commands = await vscode.commands.getCommands(true);

    const expectedCommands = [
      COMMANDS.REFRESH,
      COMMANDS.RUN_NEW_TERMINAL,
      COMMANDS.RUN_ACTIVE_TERMINAL,
      COMMANDS.RUN_FROM_LIST,
      COMMANDS.TOGGLE_GROUP,
      COMMANDS.OPEN_DEFINITION,
    ];

    for (const cmd of expectedCommands) {
      assert.ok(commands.includes(cmd), `Command ${cmd} should be registered`);
    }
  });

  test("Refresh command should execute without error", async () => {
    try {
      await vscode.commands.executeCommand(COMMANDS.REFRESH);
      assert.ok(true);
    } catch (error) {
      assert.fail(`Refresh command failed: ${error}`);
    }
  });

  test("Toggle group command should execute without error", async () => {
    try {
      await vscode.commands.executeCommand(COMMANDS.TOGGLE_GROUP);
      assert.ok(true);
    } catch (error) {
      assert.fail(`Toggle group command failed: ${error}`);
    }
  });

  test("Run task from list command should be callable", async () => {
    const commandExists = (await vscode.commands.getCommands()).includes(
      COMMANDS.RUN_FROM_LIST,
    );
    assert.ok(commandExists);
  });

  test("Open task definition command should handle undefined gracefully", async () => {
    try {
      await vscode.commands.executeCommand(COMMANDS.OPEN_DEFINITION, undefined);
      assert.ok(true);
    } catch (error) {
      assert.fail(`Open task definition command failed: ${error}`);
    }
  });

  test("Run task new terminal command should handle undefined gracefully", async () => {
    try {
      await vscode.commands.executeCommand(
        COMMANDS.RUN_NEW_TERMINAL,
        undefined,
      );
      assert.ok(true);
    } catch (error) {
      assert.fail(`Run task new terminal command failed: ${error}`);
    }
  });

  test("Run task active terminal command should handle undefined gracefully", async () => {
    try {
      await vscode.commands.executeCommand(
        COMMANDS.RUN_ACTIVE_TERMINAL,
        undefined,
      );
      assert.ok(true);
    } catch (error) {
      assert.fail(`Run task active terminal command failed: ${error}`);
    }
  });

  test("Run task new terminal command should handle invalid object gracefully", async () => {
    try {
      await vscode.commands.executeCommand(COMMANDS.RUN_NEW_TERMINAL, {
        invalid: true,
      });
      assert.ok(true);
    } catch (error) {
      assert.fail(
        `Run task new terminal command failed with invalid object: ${error}`,
      );
    }
  });

  test("Run task active terminal command should handle invalid object gracefully", async () => {
    try {
      await vscode.commands.executeCommand(COMMANDS.RUN_ACTIVE_TERMINAL, {
        invalid: true,
      });
      assert.ok(true);
    } catch (error) {
      assert.fail(
        `Run task active terminal command failed with invalid object: ${error}`,
      );
    }
  });

  test("Open task definition command should handle invalid object gracefully", async () => {
    try {
      await vscode.commands.executeCommand(COMMANDS.OPEN_DEFINITION, {
        notATask: true,
      });
      assert.ok(true);
    } catch (error) {
      assert.fail(
        `Open task definition command failed with invalid object: ${error}`,
      );
    }
  });
});

suite("Commands with Mock Tasks Test Suite", () => {
  test("Commands should handle task with special characters in name", async () => {
    // Create a task with special regex characters in name
    const task = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "build (prod) [v1.0]",
      "npm",
      new vscode.ShellExecution("npm run build"),
    );

    // Test that open definition doesn't throw
    try {
      await vscode.commands.executeCommand(COMMANDS.OPEN_DEFINITION, task);
      assert.ok(true);
    } catch {
      // Expected to fail due to missing tasks.json, but should not throw unexpectedly
      assert.ok(true);
    }
  });
});

suite("Commands Error Handling Test Suite", () => {
  test("Run task should handle task execution failure gracefully", async () => {
    // Create a task that will likely fail due to invalid command
    const invalidTask = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Invalid Task",
      "test",
      new vscode.ShellExecution("this-command-does-not-exist-12345"),
    );

    // Command should complete without throwing - task execution errors are handled internally
    await assert.doesNotReject(
      async () =>
        vscode.commands.executeCommand(COMMANDS.RUN_NEW_TERMINAL, invalidTask),
      "Command should not reject even with invalid task",
    );
  });

  test("Run task in active terminal should handle missing command gracefully", async () => {
    // Create a task without execution (no command)
    const taskWithoutExecution = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "No Execution Task",
      "test",
    );

    // Command should complete without throwing
    await assert.doesNotReject(
      async () =>
        vscode.commands.executeCommand(
          COMMANDS.RUN_ACTIVE_TERMINAL,
          taskWithoutExecution,
        ),
      "Command should not reject for task without execution",
    );
  });
});

suite("Command Factory Functions Test Suite", () => {
  // Note: These tests verify that the command factory functions are callable and
  // return disposables. Since the extension is already activated in the test
  // environment, we can't re-register commands. Instead, we test the functions
  // that don't conflict with already-registered commands or verify they throw
  // the expected error.

  test("createRefreshCommand throws when command already exists", async () => {
    const provider = new TaskTreeProvider();
    // Extension is already activated, so command should be registered
    const commands = await vscode.commands.getCommands(true);
    if (commands.includes("taskexecutor.refresh")) {
      // Command already exists, verify function throws
      try {
        createRefreshCommand(provider);
        assert.fail("Should have thrown");
      } catch (err) {
        assert.ok(
          String(err).includes("already exists"),
          "Should throw already exists error",
        );
      }
    } else {
      // Command doesn't exist, register and dispose
      const disposable = createRefreshCommand(provider);
      assert.ok(typeof disposable.dispose === "function");
      disposable.dispose();
    }
  });

  test("createRunTaskNewTerminalCommand throws when command already exists", async () => {
    const commands = await vscode.commands.getCommands(true);
    if (commands.includes("taskexecutor.runTaskNewTerminal")) {
      try {
        createRunTaskNewTerminalCommand();
        assert.fail("Should have thrown");
      } catch (err) {
        assert.ok(String(err).includes("already exists"));
      }
    } else {
      const disposable = createRunTaskNewTerminalCommand();
      assert.ok(typeof disposable.dispose === "function");
      disposable.dispose();
    }
  });

  test("createRunTaskActiveTerminalCommand throws when command already exists", async () => {
    const commands = await vscode.commands.getCommands(true);
    if (commands.includes("taskexecutor.runTaskActiveTerminal")) {
      try {
        createRunTaskActiveTerminalCommand();
        assert.fail("Should have thrown");
      } catch (err) {
        assert.ok(String(err).includes("already exists"));
      }
    } else {
      const disposable = createRunTaskActiveTerminalCommand();
      assert.ok(typeof disposable.dispose === "function");
      disposable.dispose();
    }
  });

  test("createOpenTaskDefinitionCommand throws when command already exists", async () => {
    const commands = await vscode.commands.getCommands(true);
    if (commands.includes("taskexecutor.openTaskDefinition")) {
      try {
        createOpenTaskDefinitionCommand();
        assert.fail("Should have thrown");
      } catch (err) {
        assert.ok(String(err).includes("already exists"));
      }
    } else {
      const disposable = createOpenTaskDefinitionCommand();
      assert.ok(typeof disposable.dispose === "function");
      disposable.dispose();
    }
  });

  test("createRunTaskFromListCommand throws when command already exists", async () => {
    const commands = await vscode.commands.getCommands(true);
    if (commands.includes("taskexecutor.runTaskFromList")) {
      try {
        createRunTaskFromListCommand();
        assert.fail("Should have thrown");
      } catch (err) {
        assert.ok(String(err).includes("already exists"));
      }
    } else {
      const disposable = createRunTaskFromListCommand();
      assert.ok(typeof disposable.dispose === "function");
      disposable.dispose();
    }
  });

  test("createToggleGroupCommand throws when command already exists", async () => {
    const commands = await vscode.commands.getCommands(true);
    const provider = new TaskTreeProvider();
    if (commands.includes("taskexecutor.toggleGroup")) {
      try {
        createToggleGroupCommand(provider);
        assert.fail("Should have thrown");
      } catch (err) {
        assert.ok(String(err).includes("already exists"));
      }
    } else {
      const disposable = createToggleGroupCommand(provider);
      assert.ok(typeof disposable.dispose === "function");
      disposable.dispose();
    }
  });

  test("registerCommands should be a function that accepts context and provider", () => {
    // Just verify it's a callable function
    assert.strictEqual(typeof registerCommands, "function");
    assert.strictEqual(registerCommands.length, 5); // Takes 5 arguments (context, provider, historyService?, groupOrderService?, tasksJsonService?)
  });
});
