// @vitest-environment node
import { describe, expect, it } from "vitest";

import { parseJsonWithPositions, pointerToken } from "./json-positions";

const parse = (text: string) => {
  const result = parseJsonWithPositions(text);
  if (!result.ok) throw new Error(`Unexpected syntax error: ${result.message}`);
  return result;
};

const syntaxError = (text: string) => {
  const result = parseJsonWithPositions(text);
  if (result.ok) throw new Error("Expected a syntax error");
  return result;
};

describe("parseJsonWithPositions", () => {
  it("parses like JSON.parse", () => {
    const samples = [
      "null",
      "true",
      " false ",
      "0",
      "-12.5e+3",
      '"a\\n\\u00e9\\"b\\/"',
      "[]",
      "{}",
      '{"a":[1,{"b":null}],"c":"x"}',
      '"\\ud83e\\udec0"',
    ];
    for (const text of samples) expect(parse(text).value).toEqual(JSON.parse(text));
  });

  it("records where every value and key starts (1-based line and column)", () => {
    const text =
      '{\n  "deck": {\n    "name": "X"\n  },\n  "mcqs": [\n    { "answer": "B" }\n  ]\n}';
    const result = parse(text);
    expect(result.positions.get("")).toEqual({ line: 1, column: 1 });
    expect(result.positions.get("/deck")).toEqual({ line: 2, column: 11 });
    expect(result.positions.get("/deck/name")).toEqual({ line: 3, column: 13 });
    expect(result.keyPositions.get("/deck/name")).toEqual({ line: 3, column: 5 });
    expect(result.positions.get("/mcqs/0")).toEqual({ line: 6, column: 5 });
    expect(result.positions.get("/mcqs/0/answer")).toEqual({ line: 6, column: 17 });
  });

  it("counts lines the same with Windows line endings and skips a byte order mark", () => {
    const result = parse('\ufeff{\r\n  "a": 1\r\n}');
    expect(result.positions.get("/a")).toEqual({ line: 2, column: 8 });
  });

  it("escapes / and ~ in pointers", () => {
    expect(pointerToken("a/b~c")).toBe("a~1b~0c");
    const result = parse('{"a/b": 1}');
    expect(result.positions.has("/a~1b")).toBe(true);
  });

  it("reports duplicate keys and keeps the last value", () => {
    const result = parse('{"a": 1,\n "a": 2}');
    expect(result.value).toEqual({ a: 2 });
    expect(result.duplicateKeys).toEqual([{ pointer: "/a", position: { line: 2, column: 2 } }]);
  });

  it("treats a __proto__ field as plain data", () => {
    const result = parse('{"__proto__": {"polluted": true}}');
    const value = result.value as Record<string, unknown>;
    expect(Object.keys(value)).toEqual(["__proto__"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it.each([
    ['{"a": 1,}', 1, 9, /Trailing comma before }/],
    ["[1, 2,]", 1, 7, /Trailing comma before \]/],
    ["{'a': 1}", 1, 2, /Expected a field name in double quotes/],
    ["{\"a\": 'x'}", 1, 7, /double quotes/],
    ['{"a" 1}', 1, 6, /Expected : after the field name "a"/],
    ['{"a": 1 "b": 2}', 1, 9, /Expected , or }/],
    ['{\n  "a": tru\n}', 2, 8, /Unexpected word/],
    ['{"a": 01}', 1, 7, /Invalid number/],
    ['// note\n{"a": 1}', 1, 1, /Comments are not allowed/],
    ['{"a": "x', 1, 7, /Unterminated string/],
    ['{"a": "x\ny"}', 1, 9, /line breaks inside text/],
    ['{"a": "\\q"}', 1, 8, /Invalid escape/],
    ["", 1, 1, /empty/],
    ['{"a": 1', 1, 8, /ends inside an object/],
    ["[1, 2", 1, 6, /ends inside a list/],
    ['{"a": 1} x', 1, 10, /after the end/],
  ])("reports %j at its line and column", (text, line, column, message) => {
    const error = syntaxError(text);
    expect(error.message).toMatch(message);
    expect(error.position).toEqual({ line, column });
  });

  it("refuses nesting deeper than 64 levels", () => {
    expect(syntaxError("[".repeat(70) + "]".repeat(70)).message).toMatch(/nested too deeply/);
  });
});
