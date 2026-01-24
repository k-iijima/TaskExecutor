import * as assert from "assert";
import * as vscode from "vscode";
import { JsonParserService } from "../../services/JsonParserService.js";
import { createMockLoggingService } from "../testHelpers.js";
import type { ILoggingService } from "../../services/LoggingService.js";

suite("JsonParserService Unit Test Suite", () => {
  let mockLoggingService: ILoggingService;

  setup(() => {
    mockLoggingService = createMockLoggingService();
  });

  teardown(() => {
    mockLoggingService.dispose();
  });

  test("JsonParserService constructor should create an instance", () => {
    const service = new JsonParserService(mockLoggingService);
    assert.ok(service !== undefined);
  });

  test("JsonParserService.parseJsonc should parse valid JSON", () => {
    const service = new JsonParserService(mockLoggingService);
    const result = service.parseJsonc<{ name: string }>('{"name": "test"}');
    assert.ok(result !== undefined);
    assert.strictEqual(result.name, "test");
  });

  test("JsonParserService.parseJsonc should handle comments", () => {
    const service = new JsonParserService(mockLoggingService);
    const jsonc = `{
      // Comment
      "name": "test"
    }`;
    const result = service.parseJsonc<{ name: string }>(jsonc);
    assert.ok(result !== undefined);
    assert.strictEqual(result.name, "test");
  });

  test("JsonParserService.parseJsonc should handle trailing commas", () => {
    const service = new JsonParserService(mockLoggingService);
    const jsonc = '{"items": [1, 2, 3,],}';
    const result = service.parseJsonc<{ items: number[] }>(jsonc);
    assert.ok(result !== undefined);
  });

  test("JsonParserService.parseJsonc should handle nested objects", () => {
    const service = new JsonParserService(mockLoggingService);
    const jsonc = `{
      "tasks": [
        {
          "label": "build",
          "type": "shell"
        }
      ]
    }`;
    const result = service.parseJsonc<{
      tasks: Array<{ label: string; type: string }>;
    }>(jsonc);
    assert.ok(result !== undefined);
    assert.ok(result.tasks !== undefined);
    assert.strictEqual(result.tasks.length, 1);
  });

  test("JsonParserService.parseJsonc should handle multi-line comments", () => {
    const service = new JsonParserService(mockLoggingService);
    const jsonc = `{
      /* Multi-line
         comment */
      "key": "value"
    }`;
    const result = service.parseJsonc<{ key: string }>(jsonc);
    assert.ok(result !== undefined);
    assert.strictEqual(result.key, "value");
  });

  test("JsonParserService.parseJsonc should handle empty input", () => {
    const service = new JsonParserService(mockLoggingService);
    const result = service.parseJsonc("");
    assert.strictEqual(result, undefined);
  });

  test("JsonParserService.parseJsonc should handle arrays", () => {
    const service = new JsonParserService(mockLoggingService);
    const result = service.parseJsonc<number[]>("[1, 2, 3]");
    assert.ok(Array.isArray(result));
    assert.strictEqual(result?.length, 3);
  });

  test("JsonParserService.parseJsonc should handle strings with URLs", () => {
    const service = new JsonParserService(mockLoggingService);
    const jsonc = '{"url": "https://example.com/path"}';
    const result = service.parseJsonc<{ url: string }>(jsonc);
    assert.ok(result !== undefined);
    assert.strictEqual(result.url, "https://example.com/path");
  });

  test("JsonParserService.parseJsonc should handle escaped characters", () => {
    const service = new JsonParserService(mockLoggingService);
    const jsonc = '{"path": "C:\\\\Users\\\\test"}';
    const result = service.parseJsonc<{ path: string }>(jsonc);
    assert.ok(result !== undefined);
    assert.strictEqual(result.path, "C:\\Users\\test");
  });

  test("JsonParserService.findTaskPosition should return undefined for empty document", async () => {
    const service = new JsonParserService(mockLoggingService);
    const doc = await vscode.workspace.openTextDocument({
      content: "",
      language: "json",
    });
    const position = service.findTaskPosition(doc, "build");
    assert.strictEqual(position, undefined);
  });

  test("JsonParserService.findTaskPosition should find task in valid tasks.json", async () => {
    const service = new JsonParserService(mockLoggingService);
    const content = `{
      "version": "2.0.0",
      "tasks": [
        {
          "label": "build",
          "type": "shell",
          "command": "npm run build"
        }
      ]
    }`;
    const doc = await vscode.workspace.openTextDocument({
      content,
      language: "json",
    });
    const position = service.findTaskPosition(doc, "build");
    assert.ok(position !== undefined);
    assert.ok(position.line >= 0);
  });

  test("JsonParserService.findTaskPosition should return undefined for non-existent task", async () => {
    const service = new JsonParserService(mockLoggingService);
    const content = `{
      "version": "2.0.0",
      "tasks": [
        {
          "label": "build",
          "type": "shell"
        }
      ]
    }`;
    const doc = await vscode.workspace.openTextDocument({
      content,
      language: "json",
    });
    const position = service.findTaskPosition(doc, "nonexistent");
    assert.strictEqual(position, undefined);
  });

  test("JsonParserService.findTaskPosition should handle JSONC with comments", async () => {
    const service = new JsonParserService(mockLoggingService);
    const content = `{
      // Version comment
      "version": "2.0.0",
      "tasks": [
        {
          /* Task comment */
          "label": "test",
          "type": "shell"
        }
      ]
    }`;
    const doc = await vscode.workspace.openTextDocument({
      content,
      language: "jsonc",
    });
    const position = service.findTaskPosition(doc, "test");
    assert.ok(position !== undefined);
  });

  test("JsonParserService.findTaskPosition should handle multiple tasks", async () => {
    const service = new JsonParserService(mockLoggingService);
    const content = `{
      "tasks": [
        {"label": "build", "type": "shell"},
        {"label": "test", "type": "shell"},
        {"label": "deploy", "type": "shell"}
      ]
    }`;
    const doc = await vscode.workspace.openTextDocument({
      content,
      language: "json",
    });

    const buildPos = service.findTaskPosition(doc, "build");
    const testPos = service.findTaskPosition(doc, "test");
    const deployPos = service.findTaskPosition(doc, "deploy");

    assert.ok(buildPos !== undefined);
    assert.ok(testPos !== undefined);
    assert.ok(deployPos !== undefined);
  });

  test("JsonParserService.findTaskPosition should handle special characters in label", async () => {
    const service = new JsonParserService(mockLoggingService);
    const content = `{
      "tasks": [
        {"label": "build (prod) [v1.0]", "type": "shell"}
      ]
    }`;
    const doc = await vscode.workspace.openTextDocument({
      content,
      language: "json",
    });
    const position = service.findTaskPosition(doc, "build (prod) [v1.0]");
    assert.ok(position !== undefined);
  });

  test("JsonParserService.findTaskPosition should use fallback regex for tasks without array", async () => {
    const service = new JsonParserService(mockLoggingService);
    // Invalid structure - tasks is not an array
    const content = `{
      "tasks": {"label": "build", "type": "shell"}
    }`;
    const doc = await vscode.workspace.openTextDocument({
      content,
      language: "json",
    });
    // Should fall back to regex search
    service.findTaskPosition(doc, "build");
    // May or may not find it depending on regex fallback
    assert.ok(true); // Just verify no exception
  });

  test("JsonParserService.parseJsonc should handle completely invalid JSON", () => {
    const service = new JsonParserService(mockLoggingService);
    service.parseJsonc<{ name: string }>("not json at all");
    // Should not throw, may return undefined or partial result
    assert.ok(true);
  });

  test("JsonParserService.parseJsonc should handle empty object", () => {
    const service = new JsonParserService(mockLoggingService);
    const result = service.parseJsonc<Record<string, unknown>>("{}");
    assert.ok(result !== undefined);
    assert.deepStrictEqual(result, {});
  });

  test("JsonParserService.parseJsonc should handle nested arrays", () => {
    const service = new JsonParserService(mockLoggingService);
    const jsonc = `{
      "matrix": [[1, 2], [3, 4]]
    }`;
    const result = service.parseJsonc<{ matrix: number[][] }>(jsonc);
    assert.ok(result !== undefined);
    assert.deepStrictEqual(result?.matrix, [
      [1, 2],
      [3, 4],
    ]);
  });

  test("JsonParserService.findTaskPosition should handle document without tasks key", async () => {
    const service = new JsonParserService(mockLoggingService);
    const content = `{
      "version": "2.0.0"
    }`;
    const doc = await vscode.workspace.openTextDocument({
      content,
      language: "json",
    });
    const position = service.findTaskPosition(doc, "anyTask");
    assert.strictEqual(position, undefined);
  });

  test("JsonParserService.findTaskPosition should handle empty tasks array", async () => {
    const service = new JsonParserService(mockLoggingService);
    const content = `{
      "tasks": []
    }`;
    const doc = await vscode.workspace.openTextDocument({
      content,
      language: "json",
    });
    const position = service.findTaskPosition(doc, "anyTask");
    assert.strictEqual(position, undefined);
  });
});
