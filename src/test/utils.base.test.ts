import * as assert from "assert";
import * as vscode from "vscode";
import {
  escapeRegExp,
  getShellCommand,
  isCancellationError,
} from "../utils.js";
import { LoggingService, formatError } from "../services/LoggingService.js";
import {
  createMockConfigService,
  createMockLoggingService,
  ensureExtensionActivated,
} from "./testHelpers.js";
import type { IConfigService } from "../services/ConfigService.js";
import type { ILoggingService } from "../services/LoggingService.js";
import { hasErrorCode } from "../validators.js";

suite("Utils - escapeRegExp Test Suite", () => {
  test("should escape all regex special characters", () => {
    const input = ".*+?^${}()|[]\\";
    const escaped = escapeRegExp(input);
    assert.strictEqual(escaped, "\\.\\*\\+\\?\\^\\$\\{\\}\\(\\)\\|\\[\\]\\\\");

    // Verify the escaped string can be used in RegExp safely
    const regex = new RegExp(escaped);
    assert.ok(regex.test(input));
  });

  test("should not escape regular characters", () => {
    const input = "hello world 123";
    const escaped = escapeRegExp(input);
    assert.strictEqual(escaped, input);
  });

  test("should handle empty string", () => {
    assert.strictEqual(escapeRegExp(""), "");
  });

  test("should handle task names with special characters", () => {
    const taskName = "build (production)";
    const escaped = escapeRegExp(taskName);
    assert.strictEqual(escaped, "build \\(production\\)");

    // Verify it can match the original
    const regex = new RegExp(`"label"\\s*:\\s*"${escaped}"`);
    assert.ok(regex.test('"label": "build (production)"'));
  });

  test("should handle task names with quotes", () => {
    const taskName = 'task "with" quotes';
    const escaped = escapeRegExp(taskName);
    // Quotes are not regex special chars, should remain unchanged
    assert.strictEqual(escaped, taskName);
  });

  test("should handle task names with dots", () => {
    const taskName = "npm.run.build";
    const escaped = escapeRegExp(taskName);
    assert.strictEqual(escaped, "npm\\.run\\.build");
  });
});

suite("Utils - formatError Test Suite", () => {
  test("should handle Error objects", () => {
    const error = new Error("Test error message");
    const result = formatError(error);
    assert.strictEqual(result, "Test error message");
  });

  test("should handle string", () => {
    const result = formatError("simple string error");
    assert.strictEqual(result, "simple string error");
  });

  test("should handle number", () => {
    const result = formatError(404);
    assert.strictEqual(result, "404");
  });

  test("should handle null", () => {
    const result = formatError(null);
    assert.strictEqual(result, "null");
  });

  test("should handle undefined", () => {
    const result = formatError(undefined);
    assert.strictEqual(result, "undefined");
  });

  test("should handle object", () => {
    const result = formatError({ code: "ERR", msg: "fail" });
    assert.strictEqual(result, "[object Object]");
  });

  test("should handle nested Error", () => {
    const innerError = new Error("Inner error");
    const outerError = new Error("Outer error");
    outerError.cause = innerError;
    const result = formatError(outerError);
    assert.strictEqual(result, "Outer error");
  });
});

suite("Utils - getShellCommand Test Suite", () => {
  test("should extract command from ShellExecution with commandLine", () => {
    const execution = new vscode.ShellExecution("npm run build");
    const task = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Build Task",
      "npm",
      execution,
    );

    const result = getShellCommand(task);
    assert.strictEqual(result, "npm run build");
  });

  test("should extract command from ShellExecution with command and args", () => {
    const execution = new vscode.ShellExecution("npm", ["run", "test"]);
    const task = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "Test Task",
      "npm",
      execution,
    );

    const result = getShellCommand(task);
    assert.strictEqual(result, "npm run test");
  });

  test("should extract command from ProcessExecution", () => {
    const execution = new vscode.ProcessExecution("node", [
      "script.js",
      "--verbose",
    ]);
    const task = new vscode.Task(
      { type: "process" },
      vscode.TaskScope.Workspace,
      "Process Task",
      "node",
      execution,
    );

    const result = getShellCommand(task);
    assert.strictEqual(result, "node script.js --verbose");
  });

  test("should handle ProcessExecution without args", () => {
    const execution = new vscode.ProcessExecution("node");
    const task = new vscode.Task(
      { type: "process" },
      vscode.TaskScope.Workspace,
      "Simple Process Task",
      "node",
      execution,
    );

    const result = getShellCommand(task);
    assert.strictEqual(result, "node");
  });

  test("should return undefined for task without execution", () => {
    const task = new vscode.Task(
      { type: "shell" },
      vscode.TaskScope.Workspace,
      "No Execution Task",
      "test",
    );

    const result = getShellCommand(task);
    assert.strictEqual(result, undefined);
  });
});

suite("Utils - log Test Suite", () => {
  let loggingService: ILoggingService;

  setup(() => {
    // Use mock logging service to avoid VS Code DisposableStore warnings
    loggingService = createMockLoggingService();
  });

  teardown(() => {
    loggingService.dispose();
  });

  test("should not throw when called with info level", () => {
    assert.doesNotThrow(() => {
      loggingService.log("Test info message", "info");
    });
  });

  test("should not throw when called with warn level", () => {
    assert.doesNotThrow(() => {
      loggingService.log("Test warn message", "warn");
    });
  });

  test("should not throw when called with error level", () => {
    assert.doesNotThrow(() => {
      loggingService.log("Test error message", "error");
    });
  });

  test("should not throw when called with debug level", () => {
    assert.doesNotThrow(() => {
      loggingService.log("Test debug message", "debug");
    });
  });

  test("should not throw with default level", () => {
    assert.doesNotThrow(() => {
      loggingService.log("Test default message");
    });
  });
});

suite("Utils - hasErrorCode Test Suite", () => {
  test("should return false for null", () => {
    assert.strictEqual(hasErrorCode(null), false);
  });

  test("should return false for undefined", () => {
    assert.strictEqual(hasErrorCode(undefined), false);
  });

  test("should return false for string", () => {
    assert.strictEqual(hasErrorCode("error"), false);
  });

  test("should return false for object without code", () => {
    assert.strictEqual(hasErrorCode({ message: "error" }), false);
  });

  test("should return false for object with non-string code", () => {
    assert.strictEqual(hasErrorCode({ code: 404 }), false);
  });

  test("should return true for object with string code", () => {
    assert.strictEqual(hasErrorCode({ code: "ENOENT" }), true);
  });

  test("should return true for ErrorWithCode-like object", () => {
    const error = { code: "FileNotFound", message: "File not found" };
    assert.strictEqual(hasErrorCode(error), true);
  });
});

suite("Utils - LoggingService.getOutputChannel Test Suite", () => {
  let mockConfigService: IConfigService;
  let loggingService: ILoggingService;

  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  setup(() => {
    mockConfigService = createMockConfigService();
    loggingService = new LoggingService(mockConfigService);
  });

  teardown(() => {
    loggingService.dispose();
    mockConfigService.dispose();
  });

  test("should return OutputChannel", () => {
    const channel = loggingService.getOutputChannel();
    assert.ok(channel !== undefined, "Channel should be defined");
  });

  test("should return same channel on multiple calls", () => {
    const channel1 = loggingService.getOutputChannel();
    const channel2 = loggingService.getOutputChannel();
    assert.strictEqual(
      channel1,
      channel2,
      "Should return same channel instance",
    );
  });

  test("log should work and not throw", () => {
    assert.doesNotThrow(() => {
      loggingService.log("Test message");
    });
  });

  test("log should work with all log levels", () => {
    assert.doesNotThrow(() => {
      loggingService.log("Info message", "info");
      loggingService.log("Warning message", "warn");
      loggingService.log("Error message", "error");
      loggingService.log("Debug message", "debug");
    });
  });
});

suite("Utils - LoggingService lifecycle Test Suite", () => {
  let mockConfigService: IConfigService;

  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  setup(() => {
    mockConfigService = createMockConfigService();
  });

  teardown(() => {
    mockConfigService.dispose();
  });

  test("new LoggingService should allow channel creation", () => {
    const service1 = new LoggingService(mockConfigService);
    service1.getOutputChannel();
    service1.dispose();

    const service2 = new LoggingService(mockConfigService);
    const channel2 = service2.getOutputChannel();
    // New instance should return a valid channel
    assert.ok(channel2 !== undefined, "Should return a channel");
    service2.dispose();
  });
});

suite("Utils - logError Test Suite", () => {
  let mockConfigService: IConfigService;
  let loggingService: ILoggingService;

  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  setup(() => {
    mockConfigService = createMockConfigService();
    loggingService = new LoggingService(mockConfigService);
  });

  teardown(() => {
    loggingService.dispose();
    mockConfigService.dispose();
  });

  test("logError should be callable with Error object", () => {
    assert.doesNotThrow(() => {
      loggingService.logError("Test context", new Error("Test error"));
    });
  });

  test("logError should be callable with string error", () => {
    assert.doesNotThrow(() => {
      loggingService.logError("Test context", "string error");
    });
  });

  test("logError should be callable with warn level", () => {
    assert.doesNotThrow(() => {
      loggingService.logError("Test context", new Error("Test"), "warn");
    });
  });

  test("logError should handle unknown error types", () => {
    assert.doesNotThrow(() => {
      loggingService.logError("Test context", { custom: "error" });
      loggingService.logError("Test context", null);
      loggingService.logError("Test context", undefined);
      loggingService.logError("Test context", 42);
    });
  });
});

suite("Utils - isCancellationError Test Suite", () => {
  test("should return true for error with name 'Canceled'", () => {
    const error = new Error("Some message");
    error.name = "Canceled";
    assert.strictEqual(isCancellationError(error), true);
  });

  test("should return true for error with message 'Canceled'", () => {
    const error = new Error("Canceled");
    assert.strictEqual(isCancellationError(error), true);
  });

  test("should return false for regular Error", () => {
    const error = new Error("Some other error");
    assert.strictEqual(isCancellationError(error), false);
  });

  test("should return false for non-Error values", () => {
    assert.strictEqual(isCancellationError("string error"), false);
    assert.strictEqual(isCancellationError(123), false);
    assert.strictEqual(isCancellationError(null), false);
    assert.strictEqual(isCancellationError(undefined), false);
    assert.strictEqual(isCancellationError({ message: "Canceled" }), false);
  });

  test("should return false for TypeError or other named errors", () => {
    const error = new TypeError("Type error message");
    assert.strictEqual(isCancellationError(error), false);
  });
});
