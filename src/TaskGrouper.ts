import type * as vscode from "vscode";
import {
  TASK_GROUPS,
  GROUP_ORDER,
  DEFAULT_GROUP_ORDER,
  getTaskGroupDisplayName,
} from "./constants.js";

/**
 * Result of grouping tasks
 */
export interface GroupedTasks {
  /** Map of group name to tasks */
  groups: Map<string, vscode.Task[]>;
  /** Sorted group names */
  sortedGroupNames: string[];
}

/**
 * Interface for task grouping operations
 */
export interface ITaskGrouper {
  /**
   * Group tasks by their group property
   * @param tasks - Array of tasks to group
   * @returns Grouped tasks with sorted group names
   */
  groupTasks(tasks: vscode.Task[]): GroupedTasks;

  /**
   * Get the group name for a single task
   * @param task - The task to get group name for
   * @returns The group name string
   */
  getTaskGroupName(task: vscode.Task): string;

  /**
   * Sort group names by standard order
   * @param groupNames - Array of group names to sort
   * @returns Sorted array of group names
   */
  sortGroupNames(groupNames: string[]): string[];
}

/**
 * Handles task grouping and sorting logic
 */
export class TaskGrouper implements ITaskGrouper {
  /**
   * Group tasks by their group property
   */
  groupTasks(tasks: vscode.Task[]): GroupedTasks {
    const groups = new Map<string, vscode.Task[]>();

    // Classify tasks by group
    for (const task of tasks) {
      const groupName = this.getTaskGroupName(task);
      const existing = groups.get(groupName);
      if (existing !== undefined) {
        existing.push(task);
      } else {
        groups.set(groupName, [task]);
      }
    }

    // Sort group names
    const sortedGroupNames = this.sortGroupNames(Array.from(groups.keys()));

    return { groups, sortedGroupNames };
  }

  /**
   * Get the group name for a task
   */
  getTaskGroupName(task: vscode.Task): string {
    if (task.group === undefined) {
      return TASK_GROUPS.NONE;
    }

    // Use shared function from constants for consistency
    const displayName = getTaskGroupDisplayName(task.group);

    // If it's a known group, return the display name
    if (displayName !== TASK_GROUPS.OTHER) {
      return displayName;
    }

    // Use source name as group for other cases
    return task.source || TASK_GROUPS.OTHER;
  }

  /**
   * Sort group names by standard order (Build, Test, Clean, etc.)
   */
  sortGroupNames(groupNames: string[]): string[] {
    return [...groupNames].sort((a, b) => {
      const aIndex = (GROUP_ORDER as readonly string[]).indexOf(a);
      const bIndex = (GROUP_ORDER as readonly string[]).indexOf(b);
      const aOrder = aIndex !== -1 ? aIndex : DEFAULT_GROUP_ORDER;
      const bOrder = bIndex !== -1 ? bIndex : DEFAULT_GROUP_ORDER;
      return aOrder - bOrder;
    });
  }

  /**
   * Sort tasks alphabetically by name
   * @param tasks - Array of tasks to sort
   * @returns Sorted array of tasks
   */
  sortTasksByName(tasks: vscode.Task[]): vscode.Task[] {
    return [...tasks].sort((a, b) => a.name.localeCompare(b.name));
  }
}
