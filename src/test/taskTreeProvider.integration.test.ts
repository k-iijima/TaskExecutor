import * as assert from "assert";
import * as vscode from "vscode";
import { TaskTreeProvider } from "../taskTreeProvider.js";
import { ensureExtensionActivated } from "./testHelpers.js";

suite("TaskTreeProvider With Real Tasks Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("Should fetch and display real tasks from workspace", async () => {
    // This test uses actual tasks from the workspace
    const tasks = await vscode.tasks.fetchTasks();

    if (tasks.length > 0) {
      const provider = new TaskTreeProvider(true); // grouped view
      const children = await provider.getChildren();

      // Should have groups since we're in grouped view
      assert.ok(Array.isArray(children));
      assert.ok(children.length > 0, "Should have at least one group");

      // First item should be a group
      const firstGroup = children[0];
      assert.ok(firstGroup !== undefined);
      assert.ok(
        firstGroup.groupName !== undefined,
        "First item should be a group",
      );
    }
  });

  test("Should display tasks in flat view", async () => {
    const tasks = await vscode.tasks.fetchTasks();

    if (tasks.length > 0) {
      const provider = new TaskTreeProvider(false); // flat view
      const children = await provider.getChildren();

      assert.ok(Array.isArray(children));
      assert.ok(children.length > 0, "Should have at least one task");

      // In flat view, items should have tasks, not groupName
      for (const child of children) {
        assert.ok(
          child.task !== undefined,
          "Flat view items should have tasks",
        );
        assert.strictEqual(
          child.groupName,
          undefined,
          "Flat view items should not have groupName",
        );
      }
    }
  });

  test("Should get tasks within a group", async () => {
    const tasks = await vscode.tasks.fetchTasks();

    if (tasks.length > 0) {
      const provider = new TaskTreeProvider(true);
      const groups = await provider.getChildren();

      if (groups.length > 0) {
        const firstGroup = groups[0];
        if (firstGroup?.groupName !== undefined) {
          const tasksInGroup = await provider.getChildren(firstGroup);
          assert.ok(Array.isArray(tasksInGroup));
          // Each item should be a task
          for (const taskItem of tasksInGroup) {
            assert.ok(taskItem.task !== undefined, "Should have task");
          }
        }
      }
    }
  });

  test("Tasks should be sorted alphabetically in flat view", async () => {
    const tasks = await vscode.tasks.fetchTasks();

    if (tasks.length > 1) {
      const provider = new TaskTreeProvider(false);
      const children = await provider.getChildren();

      // Check alphabetical order
      for (let i = 1; i < children.length; i++) {
        const prev = children[i - 1];
        const curr = children[i];
        if (prev !== undefined && curr !== undefined) {
          const prevLabelRaw = prev.label;
          const currLabelRaw = curr.label;
          const prevLabel =
            typeof prevLabelRaw === "string"
              ? prevLabelRaw
              : (prevLabelRaw as vscode.TreeItemLabel | undefined)?.label;
          const currLabel =
            typeof currLabelRaw === "string"
              ? currLabelRaw
              : (currLabelRaw as vscode.TreeItemLabel | undefined)?.label;
          if (prevLabel !== undefined && currLabel !== undefined) {
            assert.ok(
              prevLabel.localeCompare(currLabel) <= 0,
              `Tasks should be sorted: ${prevLabel} should come before ${currLabel}`,
            );
          }
        }
      }
    }
  });

  test("Tasks within group should be sorted alphabetically", async () => {
    const tasks = await vscode.tasks.fetchTasks();

    if (tasks.length > 0) {
      const provider = new TaskTreeProvider(true);
      const groups = await provider.getChildren();

      for (const group of groups) {
        if (group?.groupName !== undefined) {
          const tasksInGroup = await provider.getChildren(group);

          for (let i = 1; i < tasksInGroup.length; i++) {
            const prev = tasksInGroup[i - 1];
            const curr = tasksInGroup[i];
            if (prev !== undefined && curr !== undefined) {
              const prevLabelRaw = prev.label;
              const currLabelRaw = curr.label;
              const prevLabel =
                typeof prevLabelRaw === "string"
                  ? prevLabelRaw
                  : (prevLabelRaw as vscode.TreeItemLabel | undefined)?.label;
              const currLabel =
                typeof currLabelRaw === "string"
                  ? currLabelRaw
                  : (currLabelRaw as vscode.TreeItemLabel | undefined)?.label;
              if (prevLabel !== undefined && currLabel !== undefined) {
                assert.ok(
                  prevLabel.localeCompare(currLabel) <= 0,
                  `Tasks in group should be sorted`,
                );
              }
            }
          }
        }
      }
    }
  });
});
