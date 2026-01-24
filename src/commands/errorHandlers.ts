import {
  logError,
  showError,
  showWarning,
  formatError,
} from "../services/index.js";

/**
 * Unified error handler for task operations
 * Logs the error and shows appropriate notification
 * @param context - Description of the operation that failed
 * @param error - The error that occurred
 * @param level - Log and notification level ('error' or 'warn')
 */
export function handleOperationError(
  context: string,
  error: unknown,
  level: "error" | "warn" = "error",
): void {
  logError(context, error, level);
  const fullMessage = `${context}: ${formatError(error)}`;
  if (level === "error") {
    showError(fullMessage);
  } else {
    showWarning(fullMessage);
  }
}
