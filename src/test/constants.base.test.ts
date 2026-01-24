import * as assert from "assert";
import * as vscode from "vscode";
import {
  COMMANDS,
  TASK_GROUPS,
  GROUP_ORDER,
  DEFAULT_GROUP_ORDER,
  TERMINAL_NAME,
  FS_ERROR_CODES,
  getTaskGroupDisplayName,
} from "../constants.js";
import {
  CONFIG_SECTION,
  CONFIG_KEYS,
  DEFAULT_CONFIG,
} from "../services/ConfigService.js";
import { validateTaskScope } from "../validators.js";

suite("Constants Test Suite", () => {
  test("COMMANDS should have all required command IDs", () => {
    assert.strictEqual(COMMANDS.REFRESH, "taskexecutor.refresh");
    assert.strictEqual(
      COMMANDS.RUN_NEW_TERMINAL,
      "taskexecutor.runTaskNewTerminal",
    );
    assert.strictEqual(
      COMMANDS.RUN_ACTIVE_TERMINAL,
      "taskexecutor.runTaskActiveTerminal",
    );
    assert.strictEqual(
      COMMANDS.OPEN_DEFINITION,
      "taskexecutor.openTaskDefinition",
    );
    assert.strictEqual(COMMANDS.RUN_FROM_LIST, "taskexecutor.runTaskFromList");
    assert.strictEqual(COMMANDS.TOGGLE_GROUP, "taskexecutor.toggleGroup");
  });

  test("CONFIG_SECTION should be taskExecutor", () => {
    assert.strictEqual(CONFIG_SECTION, "taskExecutor");
  });

  test("CONFIG_KEYS should have all required keys", () => {
    assert.strictEqual(CONFIG_KEYS.REFRESH_DEBOUNCE_MS, "refreshDebounceMs");
    assert.strictEqual(CONFIG_KEYS.DEFAULT_GROUPED_VIEW, "defaultGroupedView");
    assert.strictEqual(CONFIG_KEYS.SHOW_NOTIFICATIONS, "showNotifications");
    assert.strictEqual(CONFIG_KEYS.DEBUG_LOG, "debugLog");
  });

  test("DEFAULT_CONFIG should have correct default values", () => {
    assert.strictEqual(DEFAULT_CONFIG.REFRESH_DEBOUNCE_MS, 300);
    assert.strictEqual(DEFAULT_CONFIG.DEFAULT_GROUPED_VIEW, true);
    assert.strictEqual(DEFAULT_CONFIG.SHOW_NOTIFICATIONS, "errors");
    assert.strictEqual(DEFAULT_CONFIG.DEBUG_LOG, false);
  });

  test("TASK_GROUPS should have all standard groups", () => {
    assert.strictEqual(TASK_GROUPS.BUILD, "Build");
    assert.strictEqual(TASK_GROUPS.TEST, "Test");
    assert.strictEqual(TASK_GROUPS.CLEAN, "Clean");
    assert.strictEqual(TASK_GROUPS.REBUILD, "Rebuild");
    assert.strictEqual(TASK_GROUPS.NONE, "None");
    assert.strictEqual(TASK_GROUPS.OTHER, "Other");
  });

  test("GROUP_ORDER should have correct order", () => {
    assert.strictEqual(GROUP_ORDER[0], "Build");
    assert.strictEqual(GROUP_ORDER[1], "Test");
    assert.strictEqual(GROUP_ORDER[2], "Clean");
    assert.strictEqual(GROUP_ORDER[3], "Rebuild");
    assert.strictEqual(GROUP_ORDER[4], "None");
    assert.strictEqual(GROUP_ORDER[5], "Other");
    assert.strictEqual(GROUP_ORDER.length, 6);
  });

  test("TERMINAL_NAME should be Task Executor", () => {
    assert.strictEqual(TERMINAL_NAME, "Task Executor");
  });

  test("FS_ERROR_CODES should have file not found codes", () => {
    assert.strictEqual(FS_ERROR_CODES.FILE_NOT_FOUND, "FileNotFound");
    assert.strictEqual(FS_ERROR_CODES.ENOENT, "ENOENT");
  });
});

suite("validateTaskScope Test Suite", () => {
  test("should return invalid for undefined scope", () => {
    const result = validateTaskScope(undefined);
    assert.strictEqual(result.isValid, false);
    if (!result.isValid) {
      // Message is now localized, just verify it exists and is a string
      assert.ok(typeof result.reason === "string" && result.reason.length > 0);
    }
  });

  test("should return invalid for Global scope", () => {
    const result = validateTaskScope(vscode.TaskScope.Global);
    assert.strictEqual(result.isValid, false);
    if (!result.isValid) {
      assert.ok(typeof result.reason === "string" && result.reason.length > 0);
    }
  });

  test("should return invalid for Workspace scope", () => {
    const result = validateTaskScope(vscode.TaskScope.Workspace);
    assert.strictEqual(result.isValid, false);
    if (!result.isValid) {
      assert.ok(typeof result.reason === "string" && result.reason.length > 0);
    }
  });

  test("should return valid for WorkspaceFolder", () => {
    // Get actual workspace folders from the test environment
    const folders = vscode.workspace.workspaceFolders;
    if (folders !== undefined && folders.length > 0) {
      const folder = folders[0];
      if (folder !== undefined) {
        const result = validateTaskScope(folder);
        assert.strictEqual(result.isValid, true);
        if (result.isValid) {
          assert.ok(result.workspaceFolder.uri !== undefined);
        }
      }
    }
  });
});

suite("getTaskGroupDisplayName Test Suite", () => {
  test("should return Build for TaskGroup.Build", () => {
    assert.strictEqual(
      getTaskGroupDisplayName(vscode.TaskGroup.Build),
      "Build",
    );
  });

  test("should return Test for TaskGroup.Test", () => {
    assert.strictEqual(getTaskGroupDisplayName(vscode.TaskGroup.Test), "Test");
  });

  test("should return Clean for TaskGroup.Clean", () => {
    assert.strictEqual(
      getTaskGroupDisplayName(vscode.TaskGroup.Clean),
      "Clean",
    );
  });

  test("should return Rebuild for TaskGroup.Rebuild", () => {
    assert.strictEqual(
      getTaskGroupDisplayName(vscode.TaskGroup.Rebuild),
      "Rebuild",
    );
  });
});

suite("CONFIG_KEYS Extended Test Suite", () => {
  test("CONFIG_KEYS should have showNotifications key", () => {
    assert.strictEqual(CONFIG_KEYS.SHOW_NOTIFICATIONS, "showNotifications");
  });

  test("DEFAULT_CONFIG should have SHOW_NOTIFICATIONS", () => {
    assert.strictEqual(DEFAULT_CONFIG.SHOW_NOTIFICATIONS, "errors");
  });
});

suite("validateTaskScope Extended Test Suite", () => {
  test("should return invalid result with reason for non-folder scope", () => {
    const result = validateTaskScope(vscode.TaskScope.Global);
    assert.strictEqual(result.isValid, false);
    if (!result.isValid) {
      assert.ok(result.reason.length > 0, "Reason should not be empty");
    }
  });

  test("should handle object without uri property", () => {
    const invalidScope = { name: "test" } as unknown;
    const result = validateTaskScope(
      invalidScope as vscode.WorkspaceFolder | undefined,
    );
    assert.strictEqual(result.isValid, false);
  });

  test("should handle object with undefined uri", () => {
    const invalidScope = { uri: undefined, name: "test", index: 0 } as unknown;
    const result = validateTaskScope(
      invalidScope as vscode.WorkspaceFolder | undefined,
    );
    assert.strictEqual(result.isValid, false);
  });
});

suite("GROUP_ORDER Test Suite", () => {
  test("GROUP_ORDER should contain all standard groups", () => {
    assert.ok(GROUP_ORDER.includes("Build"));
    assert.ok(GROUP_ORDER.includes("Test"));
    assert.ok(GROUP_ORDER.includes("Clean"));
    assert.ok(GROUP_ORDER.includes("Rebuild"));
    assert.ok(GROUP_ORDER.includes("None"));
    assert.ok(GROUP_ORDER.includes("Other"));
  });

  test("GROUP_ORDER should have Build first", () => {
    assert.strictEqual(GROUP_ORDER[0], "Build");
  });

  test("DEFAULT_GROUP_ORDER should equal GROUP_ORDER length", () => {
    assert.strictEqual(DEFAULT_GROUP_ORDER, GROUP_ORDER.length);
  });
});
