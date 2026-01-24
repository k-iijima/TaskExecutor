import * as assert from "assert";
import {
  setServicesForTesting,
  showInfo,
  showWarning,
  showError,
  type INotificationService,
  type IServiceContainer,
} from "../services/index.js";
import {
  cleanupMockServices,
  createMockServiceContainerWithNotification,
  getMockExtensionContext,
  ensureExtensionActivated,
} from "./testHelpers.js";

suite("Notification Functions Test Suite", () => {
  suiteSetup(async () => {
    await ensureExtensionActivated();
  });

  test("showInfo should be callable", () => {
    assert.doesNotThrow(() => {
      showInfo("Test info message");
    });
  });

  test("showWarning should be callable", () => {
    assert.doesNotThrow(() => {
      showWarning("Test warning message");
    });
  });

  test("showError should be callable", () => {
    assert.doesNotThrow(() => {
      showError("Test error message");
    });
  });

  test("showInfo should not throw with empty message", () => {
    assert.doesNotThrow(() => {
      showInfo("");
    });
  });

  test("showWarning should not throw with empty message", () => {
    assert.doesNotThrow(() => {
      showWarning("");
    });
  });

  test("showError should not throw with empty message", () => {
    assert.doesNotThrow(() => {
      showError("");
    });
  });

  test("showInfo should not throw with long message", () => {
    assert.doesNotThrow(() => {
      showInfo("A".repeat(1000));
    });
  });

  test("showWarning should not throw with long message", () => {
    assert.doesNotThrow(() => {
      showWarning("A".repeat(1000));
    });
  });

  test("showError should not throw with long message", () => {
    assert.doesNotThrow(() => {
      showError("A".repeat(1000));
    });
  });
});

suite("Custom Notification Service Test Suite", () => {
  let currentContainer: IServiceContainer | undefined;

  teardown(() => {
    if (currentContainer) {
      currentContainer.dispose();
      currentContainer = undefined;
    }
    cleanupMockServices();
  });

  test("Custom notification service should work with all methods", () => {
    const messages: { type: string; msg: string }[] = [];
    const customService: INotificationService = {
      showInfo: (msg: string) => messages.push({ type: "info", msg }),
      showWarning: (msg: string) => messages.push({ type: "warning", msg }),
      showError: (msg: string) => messages.push({ type: "error", msg }),
      dispose: () => {},
    };
    currentContainer =
      createMockServiceContainerWithNotification(customService);
    setServicesForTesting(getMockExtensionContext(), currentContainer);

    showInfo("Service info message");
    showWarning("Service warning message");
    showError("Service error message");

    assert.strictEqual(messages.length, 3);
    assert.strictEqual(messages[0]?.type, "info");
    assert.strictEqual(messages[1]?.type, "warning");
    assert.strictEqual(messages[2]?.type, "error");
  });

  test("Custom service showInfo should capture messages", () => {
    const messages: string[] = [];
    const customService: INotificationService = {
      showInfo: (msg: string) => messages.push(msg),
      showWarning: () => {},
      showError: () => {},
      dispose: () => {},
    };
    currentContainer =
      createMockServiceContainerWithNotification(customService);
    setServicesForTesting(getMockExtensionContext(), currentContainer);

    showInfo("Service info message");
    assert.strictEqual(messages.length, 1);
    assert.strictEqual(messages[0], "Service info message");
  });

  test("Custom service showWarning should capture messages", () => {
    const messages: string[] = [];
    const customService: INotificationService = {
      showInfo: () => {},
      showWarning: (msg: string) => messages.push(msg),
      showError: () => {},
      dispose: () => {},
    };
    currentContainer =
      createMockServiceContainerWithNotification(customService);
    setServicesForTesting(getMockExtensionContext(), currentContainer);

    showWarning("Service warning message");
    assert.strictEqual(messages.length, 1);
    assert.strictEqual(messages[0], "Service warning message");
  });

  test("Custom service showError should capture messages", () => {
    const messages: string[] = [];
    const customService: INotificationService = {
      showInfo: () => {},
      showWarning: () => {},
      showError: (msg: string) => messages.push(msg),
      dispose: () => {},
    };
    currentContainer =
      createMockServiceContainerWithNotification(customService);
    setServicesForTesting(getMockExtensionContext(), currentContainer);

    showError("Service error message");
    assert.strictEqual(messages.length, 1);
    assert.strictEqual(messages[0], "Service error message");
  });

  test("Custom service methods should be equivalent to standalone functions", () => {
    const messages: string[] = [];
    const customService: INotificationService = {
      showInfo: (msg: string) => messages.push(`info:${msg}`),
      showWarning: (msg: string) => messages.push(`warning:${msg}`),
      showError: (msg: string) => messages.push(`error:${msg}`),
      dispose: () => {},
    };
    currentContainer =
      createMockServiceContainerWithNotification(customService);
    setServicesForTesting(getMockExtensionContext(), currentContainer);

    showInfo("Compare info");
    showWarning("Compare warning");
    showError("Compare error");

    assert.strictEqual(messages.length, 3);
    assert.strictEqual(messages[0], "info:Compare info");
    assert.strictEqual(messages[1], "warning:Compare warning");
    assert.strictEqual(messages[2], "error:Compare error");
  });
});

suite("Notification Service DI Test Suite", () => {
  let currentContainer: IServiceContainer | undefined;

  // Reset notification service after each test
  teardown(() => {
    if (currentContainer) {
      currentContainer.dispose();
      currentContainer = undefined;
    }
    cleanupMockServices();
  });

  test("setServices should allow custom notification service", () => {
    const messages: { type: string; message: string }[] = [];
    const mockService: INotificationService = {
      showInfo: (msg: string) => messages.push({ type: "info", message: msg }),
      showWarning: (msg: string) =>
        messages.push({ type: "warning", message: msg }),
      showError: (msg: string) =>
        messages.push({ type: "error", message: msg }),
      dispose: () => {},
    };

    currentContainer = createMockServiceContainerWithNotification(mockService);
    setServicesForTesting(getMockExtensionContext(), currentContainer);

    showInfo("Test info");
    showWarning("Test warning");
    showError("Test error");

    assert.strictEqual(messages.length, 3);
    assert.strictEqual(messages[0]?.type, "info");
    assert.strictEqual(messages[0]?.message, "Test info");
    assert.strictEqual(messages[1]?.type, "warning");
    assert.strictEqual(messages[1]?.message, "Test warning");
    assert.strictEqual(messages[2]?.type, "error");
    assert.strictEqual(messages[2]?.message, "Test error");
  });

  test("disposeServices should dispose mock services", async () => {
    const mockService: INotificationService = {
      showInfo: () => {},
      showWarning: () => {},
      showError: () => {},
      dispose: () => {},
    };

    currentContainer = createMockServiceContainerWithNotification(mockService);
    setServicesForTesting(getMockExtensionContext(), currentContainer);

    // Dispose mock services and restore original context
    currentContainer.dispose();
    currentContainer = undefined;
    cleanupMockServices();

    // Ensure services are re-initialized
    await ensureExtensionActivated();

    // After cleanup and re-initialization, services should work
    assert.doesNotThrow(() => {
      showInfo("Test");
    });
  });

  test("Default notification service should have all required methods", async () => {
    // Reset to default service
    cleanupMockServices();

    // Ensure services are re-initialized
    await ensureExtensionActivated();

    // Default service should work without throwing
    assert.doesNotThrow(() => {
      showInfo("Default info");
      showWarning("Default warning");
      showError("Default error");
    });
  });
});
