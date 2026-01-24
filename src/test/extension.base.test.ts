import * as assert from "assert";
import * as vscode from "vscode";

suite("Extension Test Suite", () => {
  test("Extension should be present", () => {
    const extension = vscode.extensions.getExtension("kiijima.taskexecutor");
    assert.ok(extension !== undefined);
  });

  test("Extension should activate", async () => {
    const extension = vscode.extensions.getExtension("kiijima.taskexecutor");
    assert.ok(extension !== undefined);

    if (extension?.isActive === false) {
      await extension.activate();
    }
    assert.ok(extension?.isActive === true);
  });

  test("View should be available", () => {
    const extension = vscode.extensions.getExtension("kiijima.taskexecutor");
    assert.ok(extension !== undefined);

    if (extension === undefined) {
      return;
    }
    const packageJSON = extension.packageJSON as Record<string, unknown>;
    const contributes = packageJSON["contributes"] as
      | Record<string, unknown>
      | undefined;
    assert.ok(contributes !== undefined);
    const views = contributes?.["views"] as Record<string, unknown> | undefined;
    assert.ok(views !== undefined);
    assert.ok(views?.["taskExecutor"] !== undefined);
  });

  test("Configuration should be available", () => {
    const config = vscode.workspace.getConfiguration("taskExecutor");
    assert.ok(config !== undefined);

    // Check default values
    const refreshDebounceMs = config.get<number>("refreshDebounceMs");
    const defaultGroupedView = config.get<boolean>("defaultGroupedView");

    assert.strictEqual(typeof refreshDebounceMs, "number");
    assert.strictEqual(typeof defaultGroupedView, "boolean");
  });

  test("Activity bar view container should be registered", () => {
    const extension = vscode.extensions.getExtension("kiijima.taskexecutor");
    assert.ok(extension !== undefined);

    if (extension === undefined) {
      return;
    }
    const packageJSON = extension.packageJSON as Record<string, unknown>;
    const contributes = packageJSON["contributes"] as
      | Record<string, unknown>
      | undefined;
    assert.ok(contributes !== undefined);
    const viewsContainers = contributes?.["viewsContainers"] as
      | Record<string, unknown>
      | undefined;
    assert.ok(viewsContainers !== undefined);
    const activityBar = viewsContainers?.["activitybar"] as
      | Array<{ id: string }>
      | undefined;
    assert.ok(activityBar !== undefined);

    const taskExecutorContainer = activityBar?.find(
      (c) => c.id === "taskExecutor",
    );
    assert.ok(taskExecutorContainer !== undefined);
  });

  test("Menu contributions should be registered", () => {
    const extension = vscode.extensions.getExtension("kiijima.taskexecutor");
    assert.ok(extension !== undefined);

    if (extension === undefined) {
      return;
    }
    const packageJSON = extension.packageJSON as Record<string, unknown>;
    const contributes = packageJSON["contributes"] as
      | Record<string, unknown>
      | undefined;
    assert.ok(contributes !== undefined);
    const menus = contributes?.["menus"] as Record<string, unknown> | undefined;
    assert.ok(menus !== undefined);
    assert.ok(menus?.["view/title"] !== undefined);
    assert.ok(menus?.["view/item/context"] !== undefined);
  });

  test("showNotifications configuration should be available", () => {
    const config = vscode.workspace.getConfiguration("taskExecutor");
    const showNotifications = config.get<string>("showNotifications");

    // Should be one of the valid values
    assert.ok(
      showNotifications === "all" ||
        showNotifications === "errors" ||
        showNotifications === "none" ||
        showNotifications === undefined,
    );
  });

  test("Configuration default values should match expected", () => {
    const config = vscode.workspace.getConfiguration("taskExecutor");

    // Get with defaults to verify they work
    const refreshDebounceMs = config.get<number>("refreshDebounceMs", 300);
    const defaultGroupedView = config.get<boolean>("defaultGroupedView", true);
    const showNotifications = config.get<string>("showNotifications", "errors");
    const debugLog = config.get<boolean>("debugLog", false);

    assert.strictEqual(refreshDebounceMs, 300);
    assert.strictEqual(defaultGroupedView, true);
    assert.strictEqual(showNotifications, "errors");
    assert.strictEqual(debugLog, false);
  });

  test("debugLog configuration should be available", () => {
    const config = vscode.workspace.getConfiguration("taskExecutor");
    const debugLog = config.get<boolean>("debugLog");

    // Should be a boolean (or undefined if not set)
    assert.ok(
      debugLog === true || debugLog === false || debugLog === undefined,
    );
  });

  test("Extension exports should be available", async () => {
    const extension = vscode.extensions.getExtension("kiijima.taskexecutor");
    assert.ok(extension !== undefined);

    if (extension !== undefined && !extension.isActive) {
      await extension.activate();
    }
    // Extension should export nothing (activate returns void)
    assert.ok(extension?.isActive === true);
  });

  test("All expected commands should be contributed", () => {
    const extension = vscode.extensions.getExtension("kiijima.taskexecutor");
    assert.ok(extension !== undefined);

    if (extension === undefined) {
      return;
    }
    const packageJSON = extension.packageJSON as Record<string, unknown>;
    const contributes = packageJSON["contributes"] as
      | Record<string, unknown>
      | undefined;
    assert.ok(contributes !== undefined);
    const commands = contributes?.["commands"] as
      | Array<{ command: string }>
      | undefined;
    assert.ok(commands !== undefined);

    const commandIds = commands?.map((c) => c.command) ?? [];

    assert.ok(
      commandIds.includes("taskexecutor.refresh"),
      "refresh command should be contributed",
    );
    assert.ok(
      commandIds.includes("taskexecutor.runTaskNewTerminal"),
      "runTaskNewTerminal command should be contributed",
    );
    assert.ok(
      commandIds.includes("taskexecutor.runTaskActiveTerminal"),
      "runTaskActiveTerminal command should be contributed",
    );
    assert.ok(
      commandIds.includes("taskexecutor.openTaskDefinition"),
      "openTaskDefinition command should be contributed",
    );
    assert.ok(
      commandIds.includes("taskexecutor.runTaskFromList"),
      "runTaskFromList command should be contributed",
    );
    assert.ok(
      commandIds.includes("taskexecutor.toggleGroup"),
      "toggleGroup command should be contributed",
    );
  });

  test("Configuration schema should have correct properties", () => {
    const extension = vscode.extensions.getExtension("kiijima.taskexecutor");
    assert.ok(extension !== undefined);

    if (extension === undefined) {
      return;
    }
    const packageJSON = extension.packageJSON as Record<string, unknown>;
    const contributes = packageJSON["contributes"] as
      | Record<string, unknown>
      | undefined;
    assert.ok(contributes !== undefined);
    const configuration = contributes?.["configuration"] as
      | { properties: Record<string, unknown> }
      | undefined;
    assert.ok(configuration !== undefined);

    const properties = configuration?.properties;
    assert.ok(properties !== undefined);

    assert.ok(
      "taskExecutor.refreshDebounceMs" in (properties ?? {}),
      "refreshDebounceMs should be defined",
    );
    assert.ok(
      "taskExecutor.defaultGroupedView" in (properties ?? {}),
      "defaultGroupedView should be defined",
    );
    assert.ok(
      "taskExecutor.showNotifications" in (properties ?? {}),
      "showNotifications should be defined",
    );
    assert.ok(
      "taskExecutor.debugLog" in (properties ?? {}),
      "debugLog should be defined",
    );
  });
});
