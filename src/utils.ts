import * as vscode from "vscode";

/**
 * Escape regex special characters for safe use in RegExp constructor
 * @param str - The string to escape
 * @returns The escaped string
 */
export function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Extract shell command string from a task's execution
 * @param task - The task to extract command from
 * @returns The shell command string, or undefined if not available
 * @remarks CustomExecution tasks return undefined as they don't have extractable commands
 */
export function getShellCommand(task: vscode.Task): string | undefined {
  const execution = task.execution;

  // CustomExecution tasks don't have extractable shell commands
  if (execution === undefined || execution instanceof vscode.CustomExecution) {
    return undefined;
  }

  // Handle ShellExecution
  if (execution instanceof vscode.ShellExecution) {
    if (typeof execution.commandLine === "string") {
      return execution.commandLine;
    } else if (execution.command !== undefined) {
      const cmd =
        typeof execution.command === "string"
          ? execution.command
          : execution.command.value;
      const args =
        execution.args
          ?.map((arg) => (typeof arg === "string" ? arg : arg.value))
          .join(" ") ?? "";
      return args !== "" ? `${cmd} ${args}` : cmd;
    }
  }

  // Handle ProcessExecution
  if (execution instanceof vscode.ProcessExecution) {
    const process = execution.process;
    const args = execution.args;
    // Runtime check - args can be undefined depending on task configuration
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    const argsStr = args !== undefined ? args.join(" ") : "";
    return argsStr !== "" ? `${process} ${argsStr}` : process;
  }

  return undefined;
}

/**
 * Check if an error is a CancellationError from VS Code
 * @param error - The error to check
 * @returns True if the error is a cancellation error
 */
export function isCancellationError(error: unknown): boolean {
  if (error instanceof Error) {
    // VS Code throws errors with name "Canceled" when operations are cancelled
    return error.name === "Canceled" || error.message === "Canceled";
  }
  return false;
}
