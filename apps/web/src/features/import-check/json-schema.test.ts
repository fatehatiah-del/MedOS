// @vitest-environment node
import { describe, expect, it } from "vitest";

import { DECK_SCHEMA } from "./deck-schema";
import { type JsonSchema, assertSupported, typeOf, validate } from "./json-schema";

describe("validate", () => {
  it("checks types, saying what was expected and what was found", () => {
    expect(validate(1, { type: "string" })).toEqual([
      {
        pointer: "",
        keyword: "type",
        message: "must be text in double quotes, but is a whole number",
      },
    ]);
    expect(validate(1.5, { type: "integer" })[0]!.message).toBe(
      "must be a whole number, but is a number",
    );
    expect(validate(2, { type: "number" })).toEqual([]);
    expect(validate(null, { type: ["string", "null"] })).toEqual([]);
  });

  it("stops at a type error instead of piling up follow-on errors", () => {
    expect(validate("x", { type: "array", minItems: 2, items: { type: "string" } })).toHaveLength(
      1,
    );
  });

  it("checks const and enum", () => {
    expect(validate("b", { enum: ["a", "c"] })[0]!.message).toBe(
      'must be one of "a", "c", but is "b"',
    );
    expect(validate(2, { const: 1 })[0]!.message).toBe("must be 1, but is 2");
    expect(validate({ a: [1] }, { const: { a: [1] } })).toEqual([]);
  });

  it("checks text length in characters, not UTF-16 units, and patterns", () => {
    expect(validate("🫀", { type: "string", maxLength: 1 })).toEqual([]);
    expect(validate("", { type: "string", minLength: 1 })[0]!.message).toBe("must not be empty");
    expect(validate("abcd", { type: "string", maxLength: 3 })[0]!.message).toBe(
      "is 4 characters long; the limit is 3",
    );
    expect(validate("Z", { type: "string", pattern: "^[A-H]$" })[0]!.keyword).toBe("pattern");
  });

  it("checks numbers and arrays, item by item with pointers", () => {
    expect(validate(0, { minimum: 1 })[0]!.message).toBe("must be at least 1");
    expect(validate(9, { maximum: 8 })[0]!.message).toBe("must be at most 8");
    const issues = validate(["a", 2, "c", 4], {
      type: "array",
      maxItems: 3,
      items: { type: "string" },
    });
    expect(issues.map((issue) => [issue.pointer, issue.keyword])).toEqual([
      ["", "maxItems"],
      ["/1", "type"],
      ["/3", "type"],
    ]);
    expect(validate(["a"], { minItems: 2 })[0]!.message).toBe(
      "must have at least 2 items, but has 1",
    );
  });

  it("checks required and unknown fields of objects", () => {
    const schema: JsonSchema = {
      type: "object",
      required: ["name"],
      additionalProperties: false,
      properties: { name: { type: "string" }, size: { type: "integer" } },
    };
    expect(validate({ size: 1, colour: "red" }, schema)).toEqual([
      {
        pointer: "",
        keyword: "required",
        field: "name",
        message: 'is missing the required field "name"',
      },
      {
        pointer: "/colour",
        keyword: "additionalProperties",
        field: "colour",
        message: 'unknown field "colour"; allowed here: "name", "size"',
      },
    ]);
  });

  it("does not treat inherited names such as toString as known fields", () => {
    const schema: JsonSchema = { type: "object", additionalProperties: false, properties: {} };
    expect(validate({ toString: 1 }, schema)[0]!.keyword).toBe("additionalProperties");
  });

  it("resolves $ref to $defs and escapes field names in pointers", () => {
    const schema: JsonSchema = {
      type: "object",
      additionalProperties: { $ref: "#/$defs/n" },
      $defs: { n: { type: "integer" } },
    };
    expect(validate({ "a/b": "x" }, schema)[0]!.pointer).toBe("/a~1b");
  });

  it("passes the hint of the schema that failed", () => {
    expect(validate("x", { type: "integer", "x-hint": "A number." })[0]!.hint).toBe("A number.");
  });

  it("names JSON types", () => {
    expect([null, true, 1, 1.5, "s", [], {}].map(typeOf)).toEqual([
      "null",
      "boolean",
      "integer",
      "number",
      "string",
      "array",
      "object",
    ]);
  });
});

describe("assertSupported", () => {
  it("accepts the deck schema", () => {
    expect(() => assertSupported(DECK_SCHEMA)).not.toThrow();
  });

  it("refuses keywords this validator does not implement", () => {
    expect(() => assertSupported({ oneOf: [] } as unknown as JsonSchema)).toThrow(
      /Unsupported JSON Schema keyword "oneOf"/,
    );
    expect(() =>
      assertSupported({ properties: { a: { uniqueItems: true } } } as unknown as JsonSchema),
    ).toThrow(/at #\/properties\/a/);
  });

  it("refuses references it cannot resolve and invalid patterns", () => {
    expect(() => assertSupported({ $ref: "#/$defs/missing" })).toThrow(/Cannot resolve/);
    expect(() => assertSupported({ $ref: "https://example.com/x" })).toThrow(/Cannot resolve/);
    expect(() => assertSupported({ pattern: "(" })).toThrow();
  });
});
