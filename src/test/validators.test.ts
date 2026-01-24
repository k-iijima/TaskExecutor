import * as assert from "assert";
import * as vscode from "vscode";
import {
  validateTaskScope,
  hasErrorCode,
  isTaskTreeItem,
  isVscodeTask,
  getTaskFromArg,
  getTaskFromArgWithWarning,
} from "../validators.js";
import { TaskTreeItem } from "../taskTreeProvider.js";
import { createMockTask, ensureExtensionActivated } from "./testHelpers.js";

suite("Validators Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  suite("validateTaskScope", () => {
    test("should return invalid for Global scope", () => {
      const result = validateTaskScope(vscode.TaskScope.Global);
      assert.strictEqual(result.isValid, false);
    });

    test("should return invalid for Workspace scope", () => {
      const result = validateTaskScope(vscode.TaskScope.Workspace);
      assert.strictEqual(result.isValid, false);
    });

    test("should return invalid for undefined", () => {
      const result = validateTaskScope(undefined);
      assert.strictEqual(result.isValid, false);
    });

    test("should return valid for WorkspaceFolder", () => {
      const workspaceFolder: vscode.WorkspaceFolder = {
        uri: vscode.Uri.file("/test/path"),
        name: "test",
        index: 0,
      };
      const result = validateTaskScope(workspaceFolder);
      assert.strictEqual(result.isValid, true);
      if (result.isValid) {
        assert.strictEqual(result.workspaceFolder, workspaceFolder);
      }
    });
  });

  suite("hasErrorCode", () => {
    test("should return true for error with string code", () => {
      const error = { code: "ENOENT", message: "File not found" };
      assert.strictEqual(hasErrorCode(error), true);
    });

    test("should return false for error without code", () => {
      const error = new Error("Regular error");
      assert.strictEqual(hasErrorCode(error), false);
    });

    test("should return false for null", () => {
      assert.strictEqual(hasErrorCode(null), false);
    });

    test("should return false for undefined", () => {
      assert.strictEqual(hasErrorCode(undefined), false);
    });

    test("should return false for error with numeric code", () => {
      const error = { code: 123, message: "Numeric code" };
      assert.strictEqual(hasErrorCode(error), false);
    });
  });

  suite("isTaskTreeItem", () => {
    test("should return true for TaskTreeItem", () => {
      const item = new TaskTreeItem(
        "test",
        vscode.TreeItemCollapsibleState.None,
      );
      assert.strictEqual(isTaskTreeItem(item), true);
    });

    test("should return false for plain object", () => {
      const obj = { label: "test" };
      assert.strictEqual(isTaskTreeItem(obj), false);
    });

    test("should return false for null", () => {
      assert.strictEqual(isTaskTreeItem(null), false);
    });

    test("should return false for undefined", () => {
      assert.strictEqual(isTaskTreeItem(undefined), false);
    });

    test("should return false for string", () => {
      assert.strictEqual(isTaskTreeItem("test"), false);
    });
  });

  suite("isVscodeTask", () => {
    test("should return true for valid task", () => {
      const task = createMockTask("test", "shell");
      assert.strictEqual(isVscodeTask(task), true);
    });

    test("should return false for plain object without required properties", () => {
      const obj = { name: "test" };
      assert.strictEqual(isVscodeTask(obj), false);
    });

    test("should return false for null", () => {
      assert.strictEqual(isVscodeTask(null), false);
    });

    test("should return false for undefined", () => {
      assert.strictEqual(isVscodeTask(undefined), false);
    });
  });

  suite("getTaskFromArg", () => {
    test("should return task from TaskTreeItem with task", () => {
      const task = createMockTask("test", "shell");
      const item = new TaskTreeItem(
        "test",
        vscode.TreeItemCollapsibleState.None,
        task,
      );
      const result = getTaskFromArg(item);
      assert.strictEqual(result, task);
    });

    test("should return undefined from TaskTreeItem without task", () => {
      const item = new TaskTreeItem(
        "group",
        vscode.TreeItemCollapsibleState.Expanded,
        undefined,
        "Build",
      );
      const result = getTaskFromArg(item);
      assert.strictEqual(result, undefined);
    });

    test("should return task directly if passed", () => {
      const task = createMockTask("test", "shell");
      const result = getTaskFromArg(task);
      assert.strictEqual(result, task);
    });

    test("should return undefined for invalid argument", () => {
      const result = getTaskFromArg("invalid");
      assert.strictEqual(result, undefined);
    });
  });

  suite("getTaskFromArgWithWarning", () => {
    test("should return task when valid", () => {
      const task = createMockTask("test", "shell");
      const result = getTaskFromArgWithWarning(task);
      assert.strictEqual(result, task);
    });

    test("should return undefined and not log when showWarningOnInvalid is false", () => {
      const logs: string[] = [];
      const log = (msg: string): void => {
        logs.push(msg);
      };
      const result = getTaskFromArgWithWarning("invalid", {
        showWarningOnInvalid: false,
        log,
      });
      assert.strictEqual(result, undefined);
      assert.strictEqual(logs.length, 0);
    });

    test("should return undefined and log when showWarningOnInvalid is true", () => {
      const logs: { message: string; level: string }[] = [];
      const log = (msg: string, level?: "warn" | "error"): void => {
        logs.push({ message: msg, level: level ?? "info" });
      };
      const result = getTaskFromArgWithWarning("invalid", {
        showWarningOnInvalid: true,
        log,
      });
      assert.strictEqual(result, undefined);
      assert.strictEqual(logs.length, 1);
      assert.strictEqual(logs[0]?.level, "warn");
    });

    test("should not log for undefined input even with showWarningOnInvalid", () => {
      const logs: string[] = [];
      const log = (msg: string): void => {
        logs.push(msg);
      };
      const result = getTaskFromArgWithWarning(undefined, {
        showWarningOnInvalid: true,
        log,
      });
      assert.strictEqual(result, undefined);
      assert.strictEqual(logs.length, 0);
    });
  });
});
