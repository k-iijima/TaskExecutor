import * as assert from "assert";
import * as vscode from "vscode";
import { COMMANDS } from "../constants.js";
import {
  createToggleFavoriteCommand,
  createClearRecentTasksCommand,
} from "../commands/historyCommands.js";
import { ensureExtensionActivated } from "./testHelpers.js";

suite("History Commands Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  suite("Command Registration", () => {
    test("toggleFavorite command should be registered", async () => {
      const commands = await vscode.commands.getCommands(true);
      assert.ok(
        commands.includes(COMMANDS.TOGGLE_FAVORITE),
        `Command ${COMMANDS.TOGGLE_FAVORITE} should be registered`,
      );
    });

    test("clearRecentTasks command should be registered", async () => {
      const commands = await vscode.commands.getCommands(true);
      assert.ok(
        commands.includes(COMMANDS.CLEAR_RECENT),
        `Command ${COMMANDS.CLEAR_RECENT} should be registered`,
      );
    });
  });

  suite("Command Execution", () => {
    test("clearRecentTasks command should execute without error", async () => {
      try {
        await vscode.commands.executeCommand(COMMANDS.CLEAR_RECENT);
        assert.ok(true);
      } catch (error) {
        assert.fail(`clearRecentTasks command failed: ${error}`);
      }
    });

    test("toggleFavorite command should handle undefined argument gracefully", async () => {
      try {
        // When called without argument, should not throw
        await vscode.commands.executeCommand(COMMANDS.TOGGLE_FAVORITE);
        assert.ok(true);
      } catch (error) {
        assert.fail(`toggleFavorite command failed: ${error}`);
      }
    });
  });

  suite("Factory Functions", () => {
    test("createToggleFavoriteCommand should be a function", () => {
      assert.strictEqual(typeof createToggleFavoriteCommand, "function");
    });

    test("createClearRecentTasksCommand should be a function", () => {
      assert.strictEqual(typeof createClearRecentTasksCommand, "function");
    });
  });
});
