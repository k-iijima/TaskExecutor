import * as assert from "assert";
import { createDebouncedRefresh } from "../commands/index.js";
import {
  setupMockServices,
  cleanupMockServices,
  ensureExtensionActivated,
} from "./testHelpers.js";

/**
 * Test timing constants (in milliseconds)
 */
const TEST_TIMING = {
  /** Short debounce delay for testing */
  DEBOUNCE_SHORT_MS: 50,
  /** Standard debounce delay for testing */
  DEBOUNCE_STANDARD_MS: 100,
  /** Wait time after debounce to verify completion */
  WAIT_AFTER_DEBOUNCE_MS: 100,
} as const;

suite("createDebouncedRefresh Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
    // Ensure services are initialized for debounce tests that call log()
    setupMockServices();
  });

  suiteTeardown(() => {
    cleanupMockServices();
  });

  test("should create debounced refresh function", () => {
    const mockProvider = {
      refresh: () => {},
      toggleGroupedView: () => {},
      isGroupedView: () => true,
      getTasks: () => Promise.resolve([]),
    };

    const result = createDebouncedRefresh(
      mockProvider,
      TEST_TIMING.DEBOUNCE_STANDARD_MS,
    );
    assert.ok(result.debouncedRefresh !== undefined);
    assert.ok(result.cancel !== undefined);
    assert.strictEqual(typeof result.debouncedRefresh, "function");
    assert.strictEqual(typeof result.cancel, "function");
  });

  test("debouncedRefresh should be callable", () => {
    const mockProvider = {
      refresh: () => {},
      toggleGroupedView: () => {},
      isGroupedView: () => true,
      getTasks: () => Promise.resolve([]),
    };

    const result = createDebouncedRefresh(
      mockProvider,
      TEST_TIMING.DEBOUNCE_STANDARD_MS,
    );
    assert.doesNotThrow(() => {
      result.debouncedRefresh();
    });
    // Clean up
    result.cancel();
  });

  test("cancel should be callable", () => {
    const mockProvider = {
      refresh: () => {},
      toggleGroupedView: () => {},
      isGroupedView: () => true,
      getTasks: () => Promise.resolve([]),
    };

    const result = createDebouncedRefresh(
      mockProvider,
      TEST_TIMING.DEBOUNCE_STANDARD_MS,
    );
    assert.doesNotThrow(() => {
      result.cancel();
    });
  });

  test("cancel can be called multiple times", () => {
    const mockProvider = {
      refresh: () => {},
      toggleGroupedView: () => {},
      isGroupedView: () => true,
      getTasks: () => Promise.resolve([]),
    };

    const result = createDebouncedRefresh(
      mockProvider,
      TEST_TIMING.DEBOUNCE_STANDARD_MS,
    );
    assert.doesNotThrow(() => {
      result.cancel();
      result.cancel();
      result.cancel();
    });
  });

  test("debouncedRefresh should debounce multiple calls", (done) => {
    let refreshCount = 0;
    const mockProvider = {
      refresh: () => {
        refreshCount++;
      },
      toggleGroupedView: () => {},
      isGroupedView: () => true,
      getTasks: () => Promise.resolve([]),
    };

    const result = createDebouncedRefresh(
      mockProvider,
      TEST_TIMING.DEBOUNCE_SHORT_MS,
    );

    // Call multiple times rapidly
    result.debouncedRefresh();
    result.debouncedRefresh();
    result.debouncedRefresh();

    // Wait for debounce to complete
    setTimeout(() => {
      // Should only have refreshed once due to debouncing
      assert.strictEqual(refreshCount, 1);
      result.cancel();
      done();
    }, TEST_TIMING.WAIT_AFTER_DEBOUNCE_MS);
  });

  test("cancel should prevent pending refresh", (done) => {
    let refreshCount = 0;
    const mockProvider = {
      refresh: () => {
        refreshCount++;
      },
      toggleGroupedView: () => {},
      isGroupedView: () => true,
      getTasks: () => Promise.resolve([]),
    };

    const result = createDebouncedRefresh(
      mockProvider,
      TEST_TIMING.DEBOUNCE_SHORT_MS,
    );

    // Trigger debounced refresh
    result.debouncedRefresh();

    // Clear immediately
    result.cancel();

    // Wait and verify refresh was not called
    setTimeout(() => {
      assert.strictEqual(refreshCount, 0);
      done();
    }, TEST_TIMING.WAIT_AFTER_DEBOUNCE_MS);
  });
});
