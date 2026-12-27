/*
 * A JSON parser (RFC 8259) that remembers where every value starts, so a
 * validation problem can be reported as "line 12, column 7" instead of only
 * a path. JSON.parse gives no positions, and its syntax errors differ between
 * engines, so syntax errors are reported here in plain words too.
 *
 * Positions are 1-based; columns count UTF-16 code units, as editors do for
 * almost all text.
 */

export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export interface Position {
  line: number;
  column: number;
}

export interface ParsedJson {
  ok: true;
  value: JsonValue;
  /** JSON Pointer (RFC 6901) of every value → where the value starts. */
  positions: ReadonlyMap<string, Position>;
  /** JSON Pointer of every object member → where its key starts. */
  keyPositions: ReadonlyMap<string, Position>;
  /** Keys that appear twice in one object; the last one wins, as in JSON.parse. */
  duplicateKeys: readonly { pointer: string; position: Position }[];
}

export interface JsonSyntaxError {
  ok: false;
  message: string;
  position: Position;
}

/** Escape one reference token of a JSON Pointer. */
export function pointerToken(key: string | number): string {
  return String(key).replaceAll("~", "~0").replaceAll("/", "~1");
}

class Parser {
  private index = 0;
  private line = 1;
  private lineStart = 0;
  readonly positions = new Map<string, Position>();
  readonly keyPositions = new Map<string, Position>();
  readonly duplicateKeys: { pointer: string; position: Position }[] = [];

  constructor(private readonly text: string) {}

  position(at = this.index): Position {
    // Only called for the current index or one on the current line.
    return { line: this.line, column: at - this.lineStart + 1 };
  }

  fail(message: string, at = this.index): never {
    throw new SyntaxErrorAt(message, this.position(at));
  }

  private skipWhitespace() {
    for (;;) {
      const ch = this.text[this.index];
      if (ch === " " || ch === "\t" || ch === "\r") this.index++;
      else if (ch === "\n") {
        this.index++;
        this.line++;
        this.lineStart = this.index;
      } else if (
        ch === "/" &&
        (this.text[this.index + 1] === "/" || this.text[this.index + 1] === "*")
      ) {
        this.fail("Comments are not allowed in JSON.");
      } else return;
    }
  }

  parseDocument(): JsonValue {
    if (this.text.charCodeAt(0) === 0xfeff) {
      this.index = 1;
      this.lineStart = 1;
    }
    this.skipWhitespace();
    if (this.index >= this.text.length) this.fail("The file is empty.");
    const value = this.parseValue("");
    this.skipWhitespace();
    if (this.index < this.text.length) {
      this.fail("Unexpected text after the end of the JSON document.");
    }
    return value;
  }

  private parseValue(pointer: string, depth = 0): JsonValue {
    if (depth > 64) this.fail("The JSON is nested too deeply (more than 64 levels).");
    this.positions.set(pointer, this.position());
    const ch = this.text[this.index];
    switch (ch) {
      case "{":
        return this.parseObject(pointer, depth);
      case "[":
        return this.parseArray(pointer, depth);
      case '"':
        return this.parseString();
      case "t":
        return this.parseLiteral("true", true);
      case "f":
        return this.parseLiteral("false", false);
      case "n":
        return this.parseLiteral("null", null);
      case undefined:
        return this.fail("The JSON ends too early: a value is missing.");
      case "'":
        return this.fail('Strings must use double quotes ("), not single quotes.');
      default:
        if (ch === "-" || (ch >= "0" && ch <= "9")) return this.parseNumber();
        return this.fail(`Unexpected character ${describe(ch)}: expected a value.`);
    }
  }

  private parseLiteral<T>(word: string, value: T): T {
    if (this.text.startsWith(word, this.index)) {
      this.index += word.length;
      return value;
    }
    return this.fail(
      "Unexpected word: expected a value (text in double quotes, a number, true, false or null).",
    );
  }

  private parseNumber(): number {
    const match = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(this.text.slice(this.index));
    if (!match) this.fail("Invalid number.");
    const next = this.text[this.index + match[0].length];
    if (next !== undefined && /[\w.]/.test(next)) {
      this.fail("Invalid number (leading zeros, a trailing point and words are not allowed).");
    }
    this.index += match[0].length;
    return Number(match[0]);
  }

  private parseString(): string {
    const start = this.index;
    this.index++; // opening quote
    let out = "";
    for (;;) {
      const ch = this.text[this.index];
      if (ch === undefined) this.fail('Unterminated string: a closing " is missing.', start);
      if (ch === '"') {
        this.index++;
        return out;
      }
      if (ch === "\n" || ch === "\r") {
        this.fail("Unterminated string: line breaks inside text must be written as \\n.");
      }
      if (ch < " ") this.fail("Control characters inside text must be escaped.");
      if (ch === "\\") {
        const esc = this.text[this.index + 1];
        const simple: Record<string, string> = {
          '"': '"',
          "\\": "\\",
          "/": "/",
          b: "\b",
          f: "\f",
          n: "\n",
          r: "\r",
          t: "\t",
        };
        if (esc !== undefined && esc in simple) {
          out += simple[esc];
          this.index += 2;
        } else if (esc === "u") {
          const hex = this.text.slice(this.index + 2, this.index + 6);
          if (!/^[0-9a-fA-F]{4}$/.test(hex))
            this.fail("Invalid \\u escape: four hex digits expected.");
          out += String.fromCharCode(Number.parseInt(hex, 16));
          this.index += 6;
        } else {
          this.fail(`Invalid escape \\${esc ?? ""} inside text.`);
        }
        continue;
      }
      out += ch;
      this.index++;
    }
  }

  private parseArray(pointer: string, depth: number): JsonValue[] {
    this.index++; // [
    const out: JsonValue[] = [];
    this.skipWhitespace();
    if (this.text[this.index] === "]") {
      this.index++;
      return out;
    }
    for (;;) {
      this.skipWhitespace();
      if (this.text[this.index] === "]")
        this.fail("Trailing comma before ] is not allowed in JSON.");
      out.push(this.parseValue(`${pointer}/${out.length}`, depth + 1));
      this.skipWhitespace();
      const ch = this.text[this.index];
      if (ch === ",") {
        this.index++;
        continue;
      }
      if (ch === "]") {
        this.index++;
        return out;
      }
      return this.fail(
        ch === undefined
          ? "The JSON ends inside a list: ] is missing."
          : "Expected , or ] after a list item.",
      );
    }
  }

  private parseObject(pointer: string, depth: number): { [key: string]: JsonValue } {
    this.index++; // {
    const out: { [key: string]: JsonValue } = Object.create(null) as { [key: string]: JsonValue };
    this.skipWhitespace();
    if (this.text[this.index] === "}") {
      this.index++;
      return out;
    }
    for (;;) {
      this.skipWhitespace();
      const ch = this.text[this.index];
      if (ch === "}") this.fail("Trailing comma before } is not allowed in JSON.");
      if (ch !== '"') {
        this.fail(
          ch === undefined
            ? "The JSON ends inside an object: } is missing."
            : "Expected a field name in double quotes.",
        );
      }
      const keyPosition = this.position();
      const key = this.parseString();
      const memberPointer = `${pointer}/${pointerToken(key)}`;
      if (Object.prototype.hasOwnProperty.call(out, key)) {
        this.duplicateKeys.push({ pointer: memberPointer, position: keyPosition });
      }
      this.keyPositions.set(memberPointer, keyPosition);
      this.skipWhitespace();
      if (this.text[this.index] !== ":") this.fail(`Expected : after the field name "${key}".`);
      this.index++;
      this.skipWhitespace();
      out[key] = this.parseValue(memberPointer, depth + 1);
      this.skipWhitespace();
      const next = this.text[this.index];
      if (next === ",") {
        this.index++;
        continue;
      }
      if (next === "}") {
        this.index++;
        // Prototype-less, so a "__proto__" field is just data.
        return out;
      }
      return this.fail(
        next === undefined
          ? "The JSON ends inside an object: } is missing."
          : "Expected , or } after a field's value.",
      );
    }
  }
}

class SyntaxErrorAt extends Error {
  constructor(
    message: string,
    readonly position: Position,
  ) {
    super(message);
  }
}

function describe(ch: string): string {
  const code = ch.codePointAt(0)!;
  return code < 0x20 ? `U+${code.toString(16).toUpperCase().padStart(4, "0")}` : `"${ch}"`;
}

export function parseJsonWithPositions(text: string): ParsedJson | JsonSyntaxError {
  const parser = new Parser(text);
  try {
    const value = parser.parseDocument();
    return {
      ok: true,
      value,
      positions: parser.positions,
      keyPositions: parser.keyPositions,
      duplicateKeys: parser.duplicateKeys,
    };
  } catch (error) {
    if (error instanceof SyntaxErrorAt) {
      return { ok: false, message: error.message, position: error.position };
    }
    throw error;
  }
}
