import * as assert from "assert";
import { handleOperationError } from "../commands/errorHandlers.js";
import {
  setupMockServices,
  cleanupMockServices,
  ensureExtensionActivated,
} from "./testHelpers.js";
import type {
  IServiceContainer,
  INotificationService,
  ILoggingService,
} from "../services/index.js";

type MockContainer = IServiceContainer & {
  notification: INotificationService & {
    messages: { type: string; message: string }[];
  };
  logging: ILoggingService & { logs: { message: string; level: string }[] };
};

suite("Error Handlers Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  let mockContainer: MockContainer;

  setup(() => {
    mockContainer = setupMockServices();
  });

  teardown(() => {
    cleanupMockServices();
  });

  suite("handleOperationError", () => {
    test("should log error and show error notification by default", () => {
      const error = new Error("Test error");
      handleOperationError("Operation failed", error);

      // Check logging
      const errorLogs = mockContainer.logging.logs.filter(
        (log: { level: string }) => log.level === "error",
      );
      assert.strictEqual(errorLogs.length, 1);
      assert.ok(errorLogs[0]?.message.includes("Operation failed"));
      assert.ok(errorLogs[0]?.message.includes("Test error"));

      // Check notification
      const errorNotifications = mockContainer.notification.messages.filter(
        (msg: { type: string }) => msg.type === "error",
      );
      assert.strictEqual(errorNotifications.length, 1);
      assert.ok(errorNotifications[0]?.message.includes("Operation failed"));
    });

    test("should log warning and show warning notification when level is warn", () => {
      const error = new Error("Warning message");
      handleOperationError("Something went wrong", error, "warn");

      // Check logging
      const warnLogs = mockContainer.logging.logs.filter(
        (log: { level: string }) => log.level === "warn",
      );
      assert.strictEqual(warnLogs.length, 1);

      // Check notification
      const warnNotifications = mockContainer.notification.messages.filter(
        (msg: { type: string }) => msg.type === "warning",
      );
      assert.strictEqual(warnNotifications.length, 1);
    });

    test("should handle non-Error objects", () => {
      handleOperationError("Operation failed", "String error");

      const errorLogs = mockContainer.logging.logs.filter(
        (log: { level: string }) => log.level === "error",
      );
      assert.ok(errorLogs[0]?.message.includes("String error"));
    });

    test("should handle null error", () => {
      handleOperationError("Operation failed", null);

      const errorLogs = mockContainer.logging.logs.filter(
        (log: { level: string }) => log.level === "error",
      );
      assert.ok(errorLogs[0]?.message.includes("null"));
    });

    test("should handle undefined error", () => {
      handleOperationError("Operation failed", undefined);

      const errorLogs = mockContainer.logging.logs.filter(
        (log: { level: string }) => log.level === "error",
      );
      assert.ok(errorLogs[0]?.message.includes("undefined"));
    });
  });
});
