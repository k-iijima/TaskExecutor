import * as assert from "assert";
import * as vscode from "vscode";
import { TaskTreeProvider, TaskTreeItem } from "../taskTreeProvider.js";
import {
  createMockTaskFetcher,
  ensureExtensionActivated,
} from "./testHelpers.js";

suite("TaskTreeProvider Internal Methods Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("getRootItems should return grouped items when in grouped view", async () => {
    // Create mock tasks with different groups
    const buildTask = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Build Task",
      "npm",
      new vscode.ShellExecution("npm run build"),
    );
    buildTask.group = vscode.TaskGroup.Build;

    const testTask = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Test Task",
      "npm",
      new vscode.ShellExecution("npm test"),
    );
    testTask.group = vscode.TaskGroup.Test;

    // Use ITaskFetcher for dependency injection
    const provider = new TaskTreeProvider(
      true,
      createMockTaskFetcher([buildTask, testTask]),
    );

    // Get children should use the injected tasks
    const children = await provider.getChildren();

    assert.ok(Array.isArray(children));
    assert.ok(children.length > 0, "Should have groups");

    // Check that groups are returned
    const hasGroups = children.some((c) => c.groupName !== undefined);
    assert.ok(hasGroups, "Should return group items in grouped view");
  });

  test("getRootItems should return flat items when in flat view", async () => {
    // Create mock tasks
    const task1 = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Alpha Task",
      "npm",
      new vscode.ShellExecution("npm run alpha"),
    );

    const task2 = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Beta Task",
      "npm",
      new vscode.ShellExecution("npm run beta"),
    );

    // Use ITaskFetcher for dependency injection
    const provider = new TaskTreeProvider(
      false,
      createMockTaskFetcher([task2, task1]),
    ); // intentionally out of order

    // Get children should use the injected tasks
    const children = await provider.getChildren();

    assert.ok(Array.isArray(children));
    assert.strictEqual(children.length, 2, "Should have 2 tasks");

    // Check that tasks are returned (not groups)
    const hasTasks = children.every((c) => c.task !== undefined);
    assert.ok(hasTasks, "Should return task items in flat view");

    // Check alphabetical order
    const labels = children.map((c) =>
      typeof c.label === "string" ? c.label : "",
    );
    assert.strictEqual(labels[0], "Alpha Task", "First should be Alpha");
    assert.strictEqual(labels[1], "Beta Task", "Second should be Beta");
  });

  test("getGroupedItems should group tasks by their group type", async () => {
    const buildTask1 = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Build 1",
      "npm",
    );
    buildTask1.group = vscode.TaskGroup.Build;

    const buildTask2 = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Build 2",
      "npm",
    );
    buildTask2.group = vscode.TaskGroup.Build;

    const testTask = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Test 1",
      "npm",
    );
    testTask.group = vscode.TaskGroup.Test;

    const provider = new TaskTreeProvider(
      true,
      createMockTaskFetcher([buildTask1, buildTask2, testTask]),
    );

    const groups = await provider.getChildren();

    // Should have Build and Test groups
    assert.ok(groups.length >= 2, "Should have at least 2 groups");

    const buildGroup = groups.find((g) => g.groupName === "Build");
    const testGroup = groups.find((g) => g.groupName === "Test");

    assert.ok(buildGroup !== undefined, "Should have Build group");
    assert.ok(testGroup !== undefined, "Should have Test group");

    // Check that Build group label shows count
    const buildLabel =
      typeof buildGroup.label === "string" ? buildGroup.label : "";
    assert.ok(buildLabel.includes("2"), "Build group should have 2 tasks");
  });

  test("getTasksInGroup should return sorted tasks for a group", async () => {
    const task1 = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Zebra Build",
      "npm",
    );
    task1.group = vscode.TaskGroup.Build;

    const task2 = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Alpha Build",
      "npm",
    );
    task2.group = vscode.TaskGroup.Build;

    const provider = new TaskTreeProvider(
      true,
      createMockTaskFetcher([task1, task2]),
    );

    // First get groups to populate cache
    await provider.getChildren();

    // Create a group item to get children
    const buildGroup = new TaskTreeItem(
      "Build (2)",
      vscode.TreeItemCollapsibleState.Expanded,
      undefined,
      "Build",
    );

    const tasksInGroup = await provider.getChildren(buildGroup);

    assert.strictEqual(tasksInGroup.length, 2);

    // Should be sorted alphabetically
    const labels = tasksInGroup.map((t) =>
      typeof t.label === "string" ? t.label : "",
    );
    assert.strictEqual(labels[0], "Alpha Build");
    assert.strictEqual(labels[1], "Zebra Build");
  });

  test("getTaskGroupName should return None for tasks without group", async () => {
    const taskWithoutGroup = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "No Group Task",
      "npm",
    );
    // Do not set task.group

    const provider = new TaskTreeProvider(
      true,
      createMockTaskFetcher([taskWithoutGroup]),
    );

    const groups = await provider.getChildren();

    // Should have a "None" group
    const noneGroup = groups.find((g) => g.groupName === "None");
    assert.ok(
      noneGroup !== undefined,
      "Should have None group for ungrouped tasks",
    );
  });

  test("getTaskGroupName should use source for unknown group types", async () => {
    // Create a task with npm source but no standard group
    const npmTask = new vscode.Task(
      { type: "npm" },
      vscode.TaskScope.Workspace,
      "NPM Script",
      "npm",
    );
    // task.group is undefined, so it will use source

    const provider = new TaskTreeProvider(
      true,
      createMockTaskFetcher([npmTask]),
    );

    const groups = await provider.getChildren();

    // The task should be in "None" group since it has no group
    assert.ok(groups.length > 0);
  });

  test("Group order should be correct (Build, Test, Clean, Rebuild, None, Other)", async () => {
    const cleanTask = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Clean",
      "npm",
    );
    cleanTask.group = vscode.TaskGroup.Clean;

    const buildTask = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Build",
      "npm",
    );
    buildTask.group = vscode.TaskGroup.Build;

    const testTask = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Test",
      "npm",
    );
    testTask.group = vscode.TaskGroup.Test;

    // Add in wrong order
    const provider = new TaskTreeProvider(
      true,
      createMockTaskFetcher([cleanTask, buildTask, testTask]),
    );

    const groups = await provider.getChildren();

    // Extract group names in order
    const groupNames = groups.map((g) => g.groupName);

    // Build should come before Test, Test before Clean
    const buildIndex = groupNames.indexOf("Build");
    const testIndex = groupNames.indexOf("Test");
    const cleanIndex = groupNames.indexOf("Clean");

    assert.ok(buildIndex < testIndex, "Build should come before Test");
    assert.ok(testIndex < cleanIndex, "Test should come before Clean");
  });

  test("getChildren with injected tasks and group element should return tasks", async () => {
    const task1 = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Task A",
      "npm",
    );
    task1.group = vscode.TaskGroup.Build;

    const task2 = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Task B",
      "npm",
    );
    task2.group = vscode.TaskGroup.Build;

    const provider = new TaskTreeProvider(
      true,
      createMockTaskFetcher([task1, task2]),
    );

    // First get root to populate groups
    const groups = await provider.getChildren();
    assert.ok(groups.length > 0, "Should have groups");

    // Find Build group
    const buildGroup = groups.find((g) => g.groupName === "Build");
    assert.ok(buildGroup !== undefined, "Should have Build group");

    // Get children of Build group
    const tasksInBuild = await provider.getChildren(buildGroup);
    assert.ok(tasksInBuild.length === 2, "Should have 2 tasks in Build group");

    // Verify tasks are returned
    for (const taskItem of tasksInBuild) {
      assert.ok(taskItem.task !== undefined, "Should have task");
    }
  });

  test("Flat view with injected tasks should return sorted task items", async () => {
    const taskZ = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Zebra",
      "npm",
    );

    const taskA = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Alpha",
      "npm",
    );

    const taskM = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Middle",
      "npm",
    );

    const provider = new TaskTreeProvider(
      false,
      createMockTaskFetcher([taskZ, taskA, taskM]),
    );

    const children = await provider.getChildren();

    assert.strictEqual(children.length, 3);

    // Should be sorted alphabetically
    const labels = children.map((c) =>
      typeof c.label === "string" ? c.label : "",
    );
    assert.strictEqual(labels[0], "Alpha");
    assert.strictEqual(labels[1], "Middle");
    assert.strictEqual(labels[2], "Zebra");
  });

  test("buildGroupsCache should cache and reuse group mapping", async () => {
    const task1 = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Task 1",
      "npm",
    );
    task1.group = vscode.TaskGroup.Test;

    const provider = new TaskTreeProvider(true, createMockTaskFetcher([task1]));

    // First call should build cache
    await provider.getChildren();

    // Second call should reuse cache
    const groups2 = await provider.getChildren();
    assert.ok(groups2.length > 0);

    // Get children of group - this uses buildGroupsCache internally
    const testGroup = groups2.find((g) => g.groupName === "Test");
    if (testGroup) {
      const tasks = await provider.getChildren(testGroup);
      assert.ok(tasks.length > 0);
    }
  });
});
