import * as vscode from "vscode";
import { parse, type ParseError } from "jsonc-parser";
import type { ParseErrorCode } from "jsonc-parser";
import { formatError, type ILoggingService } from "./LoggingService.js";
import type { IDisposable } from "../types.js";
import { escapeRegExp } from "../utils.js";
import { JSON_PATTERNS, TASK_FETCH } from "../constants.js";

/**
 * Parse error codes from jsonc-parser (re-exported as const for switch statements)
 *
 * IMPORTANT: These values are hardcoded based on jsonc-parser v3.3.1.
 * The jsonc-parser library exports ParseErrorCode as an enum, which doesn't
 * allow direct use in switch statements with TypeScript's strict mode.
 * If jsonc-parser is updated, verify these values still match the enum.
 *
 * @see https://github.com/microsoft/node-jsonc-parser/blob/main/src/main.ts
 * @version jsonc-parser 3.3.1
 */
const PARSE_ERROR_CODES = {
  InvalidSymbol: 1,
  InvalidNumberFormat: 2,
  PropertyNameExpected: 3,
  ValueExpected: 4,
  ColonExpected: 5,
  CommaExpected: 6,
  CloseBraceExpected: 7,
  CloseBracketExpected: 8,
  EndOfFileExpected: 9,
  InvalidCommentToken: 10,
  UnexpectedEndOfComment: 11,
  UnexpectedEndOfString: 12,
  UnexpectedEndOfNumber: 13,
  InvalidUnicode: 14,
  InvalidEscapeCharacter: 15,
  InvalidCharacter: 16,
} as const;

/**
 * Interface for JSON parsing service
 */
export interface IJsonParserService extends IDisposable {
  /**
   * Parse JSONC (JSON with comments) text
   * @param text - The JSONC text to parse
   * @returns The parsed object or undefined if parsing fails
   */
  parseJsonc<T>(text: string): T | undefined;

  /**
   * Find the position of a task in a document
   * @param document - The document to search
   * @param taskName - The task name to find
   * @returns Position of the task label, or undefined if not found
   */
  findTaskPosition(
    document: vscode.TextDocument,
    taskName: string,
  ): vscode.Position | undefined;
}

/**
 * JSON parsing service using jsonc-parser library
 * Provides robust parsing of tasks.json with comment support
 */
export class JsonParserService implements IJsonParserService {
  private readonly loggingService: ILoggingService;

  constructor(loggingService: ILoggingService) {
    this.loggingService = loggingService;
  }

  /**
   * Parse JSONC text with error handling
   * @param text - The JSONC text to parse
   * @returns The parsed object or undefined if parsing fails
   */
  parseJsonc<T>(text: string): T | undefined {
    const errors: ParseError[] = [];
    const result = parse(text, errors, {
      allowTrailingComma: true,
      disallowComments: false,
    }) as T | undefined;

    if (errors.length > 0) {
      const errorMessages = errors
        .map((e) => this.getParseErrorMessage(e.error))
        .join(", ");
      this.loggingService.log(
        vscode.l10n.t("log.jsoncParseErrors", errorMessages),
        "warn",
      );
    }

    return result;
  }

  /**
   * Find the position of a task label in a document
   * Uses JSONC parsing for accuracy with fallback to regex
   * @param document - The document to search
   * @param taskName - The task name to find
   * @returns Position of the task label, or undefined if not found
   */
  findTaskPosition(
    document: vscode.TextDocument,
    taskName: string,
  ): vscode.Position | undefined {
    // ReDoS protection: limit task name length
    if (taskName.length > TASK_FETCH.maxTaskNameLength) {
      this.loggingService.log(
        vscode.l10n.t("log.taskNameTooLong", String(taskName.length)),
        "warn",
      );
      return undefined;
    }

    const text = document.getText();

    try {
      // Parse JSONC to find task index
      const parsed = this.parseJsonc<{ tasks?: Array<{ label?: string }> }>(
        text,
      );

      if (parsed?.tasks && Array.isArray(parsed.tasks)) {
        const taskIndex = parsed.tasks.findIndex((t) => t.label === taskName);

        if (taskIndex !== -1) {
          return this.findNthTaskLabelPosition(
            text,
            document,
            taskName,
            taskIndex,
          );
        }
      }
    } catch (error) {
      this.loggingService.log(
        vscode.l10n.t("log.errorFindingTaskPosition", formatError(error)),
        "warn",
      );
    }

    // Fallback: simple regex search
    return this.findTaskLabelByRegex(text, document, taskName);
  }

  /**
   * Find the position of the Nth task's label in the document
   * @param text - The document text
   * @param document - The document
   * @param taskName - The task name to find
   * @param targetIndex - The index of the task in the tasks array
   * @returns Position of the task label
   */
  private findNthTaskLabelPosition(
    text: string,
    document: vscode.TextDocument,
    taskName: string,
    targetIndex: number,
  ): vscode.Position | undefined {
    const pattern = new RegExp(
      `${JSON_PATTERNS.taskLabelTemplate}${escapeRegExp(taskName)}"`,
      "g",
    );
    let match: RegExpExecArray | null;
    let currentIndex = 0;

    while ((match = pattern.exec(text)) !== null) {
      if (currentIndex === targetIndex) {
        return document.positionAt(match.index);
      }
      currentIndex++;
    }

    // If we couldn't find by index, return first match
    pattern.lastIndex = 0;
    match = pattern.exec(text);
    if (match) {
      return document.positionAt(match.index);
    }

    return undefined;
  }

  /**
   * Find task label position using regex only
   * @param text - The document text
   * @param document - The document
   * @param taskName - The task name to find
   * @returns Position of the task label
   */
  private findTaskLabelByRegex(
    text: string,
    document: vscode.TextDocument,
    taskName: string,
  ): vscode.Position | undefined {
    const pattern = new RegExp(
      `${JSON_PATTERNS.taskLabelTemplate}${escapeRegExp(taskName)}"`,
    );
    const match = pattern.exec(text);
    if (match) {
      return document.positionAt(match.index);
    }
    return undefined;
  }

  /**
   * Convert ParseErrorCode to localized human-readable message
   * @param code - The parse error code
   * @returns Localized human-readable error message
   */
  private getParseErrorMessage(code: ParseErrorCode): string {
    switch (code) {
      case PARSE_ERROR_CODES.InvalidSymbol:
        return vscode.l10n.t("parseError.invalidSymbol");
      case PARSE_ERROR_CODES.InvalidNumberFormat:
        return vscode.l10n.t("parseError.invalidNumberFormat");
      case PARSE_ERROR_CODES.PropertyNameExpected:
        return vscode.l10n.t("parseError.propertyNameExpected");
      case PARSE_ERROR_CODES.ValueExpected:
        return vscode.l10n.t("parseError.valueExpected");
      case PARSE_ERROR_CODES.ColonExpected:
        return vscode.l10n.t("parseError.colonExpected");
      case PARSE_ERROR_CODES.CommaExpected:
        return vscode.l10n.t("parseError.commaExpected");
      case PARSE_ERROR_CODES.CloseBraceExpected:
        return vscode.l10n.t("parseError.closeBraceExpected");
      case PARSE_ERROR_CODES.CloseBracketExpected:
        return vscode.l10n.t("parseError.closeBracketExpected");
      case PARSE_ERROR_CODES.EndOfFileExpected:
        return vscode.l10n.t("parseError.endOfFileExpected");
      case PARSE_ERROR_CODES.InvalidCommentToken:
        return vscode.l10n.t("parseError.invalidCommentToken");
      case PARSE_ERROR_CODES.UnexpectedEndOfComment:
        return vscode.l10n.t("parseError.unexpectedEndOfComment");
      case PARSE_ERROR_CODES.UnexpectedEndOfString:
        return vscode.l10n.t("parseError.unexpectedEndOfString");
      case PARSE_ERROR_CODES.UnexpectedEndOfNumber:
        return vscode.l10n.t("parseError.unexpectedEndOfNumber");
      case PARSE_ERROR_CODES.InvalidUnicode:
        return vscode.l10n.t("parseError.invalidUnicode");
      case PARSE_ERROR_CODES.InvalidEscapeCharacter:
        return vscode.l10n.t("parseError.invalidEscapeCharacter");
      case PARSE_ERROR_CODES.InvalidCharacter:
        return vscode.l10n.t("parseError.invalidCharacter");
      default:
        return vscode.l10n.t("parseError.unknown", String(code));
    }
  }

  dispose(): void {
    // No resources to dispose, but required by IDisposable
  }
}
