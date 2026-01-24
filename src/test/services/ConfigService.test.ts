import * as assert from "assert";
import {
  ConfigService,
  CONFIG_SECTION,
  CONFIG_KEYS,
  DEFAULT_CONFIG,
  CONFIG_CONSTRAINTS,
} from "../../services/ConfigService.js";

suite("ConfigService Test Suite", () => {
  test("ConfigService constructor should create an instance", () => {
    const service = new ConfigService();
    assert.ok(service !== undefined);
    service.dispose();
  });

  test("ConfigService.get should return default values", () => {
    const service = new ConfigService();
    // These should return default values or configured values
    const debounceMs = service.get("REFRESH_DEBOUNCE_MS");
    assert.strictEqual(typeof debounceMs, "number");
    assert.ok(debounceMs >= CONFIG_CONSTRAINTS.REFRESH_DEBOUNCE_MS.min);
    assert.ok(debounceMs <= CONFIG_CONSTRAINTS.REFRESH_DEBOUNCE_MS.max);
    service.dispose();
  });

  test("ConfigService.get for DEFAULT_GROUPED_VIEW should return boolean", () => {
    const service = new ConfigService();
    const groupedView = service.get("DEFAULT_GROUPED_VIEW");
    assert.strictEqual(typeof groupedView, "boolean");
    service.dispose();
  });

  test("ConfigService.get for SHOW_NOTIFICATIONS should return valid level", () => {
    const service = new ConfigService();
    const level = service.get("SHOW_NOTIFICATIONS");
    assert.ok(
      level === "all" || level === "errors" || level === "none",
      `Expected valid notification level, got: ${level}`,
    );
    service.dispose();
  });

  test("ConfigService.get for DEBUG_LOG should return boolean", () => {
    const service = new ConfigService();
    const debugLog = service.get("DEBUG_LOG");
    assert.strictEqual(typeof debugLog, "boolean");
    service.dispose();
  });

  test("ConfigService.get for SHOW_NOTIFICATIONS via get method", () => {
    const service = new ConfigService();
    const level = service.get("SHOW_NOTIFICATIONS");
    assert.ok(level === "all" || level === "errors" || level === "none");
    service.dispose();
  });

  test("ConfigService.get for REFRESH_DEBOUNCE_MS should return number within constraints", () => {
    const service = new ConfigService();
    const ms = service.get("REFRESH_DEBOUNCE_MS");
    assert.strictEqual(typeof ms, "number");
    assert.ok(ms >= CONFIG_CONSTRAINTS.REFRESH_DEBOUNCE_MS.min);
    assert.ok(ms <= CONFIG_CONSTRAINTS.REFRESH_DEBOUNCE_MS.max);
    service.dispose();
  });

  test("ConfigService.get for DEFAULT_GROUPED_VIEW should return boolean", () => {
    const service = new ConfigService();
    const result = service.get("DEFAULT_GROUPED_VIEW");
    assert.strictEqual(typeof result, "boolean");
    service.dispose();
  });

  test("ConfigService.getConfiguration should return WorkspaceConfiguration", () => {
    const service = new ConfigService();
    const config = service.getConfiguration();
    assert.ok(config !== undefined);
    assert.strictEqual(typeof config.get, "function");
    service.dispose();
  });

  test("CONFIG_SECTION should be taskExecutor", () => {
    assert.strictEqual(CONFIG_SECTION, "taskExecutor");
  });

  test("CONFIG_KEYS should have all required keys", () => {
    assert.strictEqual(CONFIG_KEYS.REFRESH_DEBOUNCE_MS, "refreshDebounceMs");
    assert.strictEqual(CONFIG_KEYS.DEFAULT_GROUPED_VIEW, "defaultGroupedView");
    assert.strictEqual(CONFIG_KEYS.SHOW_NOTIFICATIONS, "showNotifications");
    assert.strictEqual(CONFIG_KEYS.DEBUG_LOG, "debugLog");
  });

  test("DEFAULT_CONFIG should have all required defaults", () => {
    assert.strictEqual(DEFAULT_CONFIG.REFRESH_DEBOUNCE_MS, 300);
    assert.strictEqual(DEFAULT_CONFIG.DEFAULT_GROUPED_VIEW, true);
    assert.strictEqual(DEFAULT_CONFIG.SHOW_NOTIFICATIONS, "errors");
    assert.strictEqual(DEFAULT_CONFIG.DEBUG_LOG, false);
  });

  test("CONFIG_CONSTRAINTS should have valid ranges", () => {
    assert.strictEqual(CONFIG_CONSTRAINTS.REFRESH_DEBOUNCE_MS.min, 50);
    assert.strictEqual(CONFIG_CONSTRAINTS.REFRESH_DEBOUNCE_MS.max, 5000);
  });

  test("ConfigService.dispose should be callable", () => {
    const service = new ConfigService();
    assert.doesNotThrow(() => {
      service.dispose();
    });
  });

  test("ConfigService.onDidChangeConfiguration should be an event", () => {
    const service = new ConfigService();
    assert.strictEqual(typeof service.onDidChangeConfiguration, "function");
    // Subscribe and immediately dispose
    const disposable = service.onDidChangeConfiguration(() => {});
    assert.ok(disposable !== undefined);
    disposable.dispose();
    service.dispose();
  });
});
