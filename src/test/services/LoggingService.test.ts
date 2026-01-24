import * as assert from "assert";
import { LoggingService, formatError } from "../../services/LoggingService.js";
import {
  createMockConfigService,
  ensureExtensionActivated,
} from "../testHelpers.js";
import type { IConfigService } from "../../services/ConfigService.js";

suite("LoggingService Test Suite", () => {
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

  test("LoggingService constructor should create an instance", () => {
    const service = new LoggingService(mockConfigService);
    assert.ok(service !== undefined);
    service.dispose();
  });

  test("LoggingService.log should not throw", () => {
    const service = new LoggingService(mockConfigService);
    assert.doesNotThrow(() => {
      service.log("Test message");
      service.log("Test warning", "warn");
      service.log("Test error", "error");
    });
    service.dispose();
  });

  test("LoggingService.logError should not throw", () => {
    const service = new LoggingService(mockConfigService);
    assert.doesNotThrow(() => {
      service.logError("Test context", new Error("Test error"));
      service.logError("Test context", "string error");
      service.logError("Test context", { custom: "error" });
    });
    service.dispose();
  });

  test("LoggingService.getOutputChannel should return OutputChannel", () => {
    const service = new LoggingService(mockConfigService);
    const channel = service.getOutputChannel();
    assert.ok(channel !== undefined);
    assert.strictEqual(typeof channel.appendLine, "function");
    service.dispose();
  });

  test("LoggingService.getOutputChannel should return same channel", () => {
    const service = new LoggingService(mockConfigService);
    const channel1 = service.getOutputChannel();
    const channel2 = service.getOutputChannel();
    assert.strictEqual(channel1, channel2);
    service.dispose();
  });

  test("LoggingService.dispose should be callable", () => {
    const service = new LoggingService(mockConfigService);
    service.getOutputChannel(); // Create channel first
    assert.doesNotThrow(() => {
      service.dispose();
    });
  });

  test("LoggingService.dispose can be called multiple times", () => {
    const service = new LoggingService(mockConfigService);
    assert.doesNotThrow(() => {
      service.dispose();
      service.dispose();
    });
  });

  test("formatError should format Error objects", () => {
    const error = new Error("Test error message");
    const result = formatError(error);
    assert.strictEqual(result, "Test error message");
  });

  test("formatError should format string errors", () => {
    const result = formatError("String error");
    assert.strictEqual(result, "String error");
  });

  test("formatError should format number errors", () => {
    const result = formatError(42);
    assert.strictEqual(result, "42");
  });

  test("formatError should format null", () => {
    const result = formatError(null);
    assert.strictEqual(result, "null");
  });

  test("formatError should format undefined", () => {
    const result = formatError(undefined);
    assert.strictEqual(result, "undefined");
  });

  test("formatError should format objects", () => {
    const result = formatError({ key: "value" });
    assert.strictEqual(result, "[object Object]");
  });

  test("log with debug level should not throw", () => {
    const service = new LoggingService(mockConfigService);
    assert.doesNotThrow(() => {
      service.log("Debug message", "debug");
    });
    service.dispose();
  });
});
