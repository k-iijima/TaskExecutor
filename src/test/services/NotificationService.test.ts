import * as assert from "assert";
import { NotificationService } from "../../services/NotificationService.js";
import { createMockConfigService } from "../testHelpers.js";
import type { IConfigService } from "../../services/ConfigService.js";

suite("NotificationService Test Suite", () => {
  let mockConfigService: IConfigService;

  setup(() => {
    mockConfigService = createMockConfigService();
  });

  teardown(() => {
    mockConfigService.dispose();
  });

  test("NotificationService constructor should create an instance", () => {
    const service = new NotificationService(mockConfigService);
    assert.ok(service !== undefined);
  });

  test("NotificationService should have showInfo method", () => {
    const service = new NotificationService(mockConfigService);
    assert.strictEqual(typeof service.showInfo, "function");
  });

  test("NotificationService should have showWarning method", () => {
    const service = new NotificationService(mockConfigService);
    assert.strictEqual(typeof service.showWarning, "function");
  });

  test("NotificationService should have showError method", () => {
    const service = new NotificationService(mockConfigService);
    assert.strictEqual(typeof service.showError, "function");
  });

  test("NotificationService.showInfo should not throw", () => {
    const service = new NotificationService(mockConfigService);
    assert.doesNotThrow(() => {
      service.showInfo("Test info message");
    });
  });

  test("NotificationService.showWarning should not throw", () => {
    const service = new NotificationService(mockConfigService);
    assert.doesNotThrow(() => {
      service.showWarning("Test warning message");
    });
  });

  test("NotificationService.showError should not throw", () => {
    const service = new NotificationService(mockConfigService);
    assert.doesNotThrow(() => {
      service.showError("Test error message");
    });
  });

  test("NotificationService should handle empty messages", () => {
    const service = new NotificationService(mockConfigService);
    assert.doesNotThrow(() => {
      service.showInfo("");
      service.showWarning("");
      service.showError("");
    });
  });

  test("NotificationService should handle messages with special characters", () => {
    const service = new NotificationService(mockConfigService);
    assert.doesNotThrow(() => {
      service.showInfo("Message with 'quotes' and \"double quotes\"");
      service.showWarning("Message with <html> tags");
      service.showError("Message with unicode: 日本語 🎉");
    });
  });

  test("Multiple NotificationService instances should be independent", () => {
    const service1 = new NotificationService(mockConfigService);
    const service2 = new NotificationService(mockConfigService);
    assert.ok(service1 !== service2);
  });
});
