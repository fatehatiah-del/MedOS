import { type JsonValue, pointerToken } from "./json-positions";

/*
 * A small JSON Schema validator: the subset of draft 2020-12 that deck files
 * need, with no dependency. Schemas are plain JSON, so the same document can
 * be published for other tools to check files against.
 *
 * Unsupported keywords are refused when a schema is checked (assertSupported),
 * so a schema can never rely on a rule this validator would silently skip.
 */

export type JsonType = "object" | "array" | "string" | "integer" | "number" | "boolean" | "null";

export interface JsonSchema {
  $schema?: string;
  $id?: string;
  $ref?: string;
  $defs?: Record<string, JsonSchema>;
  title?: string;
  description?: string;
  type?: JsonType | readonly JsonType[];
  const?: JsonValue;
  enum?: readonly JsonValue[];
  properties?: Record<string, JsonSchema>;
  required?: readonly string[];
  additionalProperties?: boolean | JsonSchema;
  items?: JsonSchema;
  minItems?: number;
  maxItems?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  minimum?: number;
  maximum?: number;
  /** Not a JSON Schema keyword (ignored by other validators): a plain-words hint shown with errors. */
  "x-hint"?: string;
}

const SUPPORTED = new Set<string>([
  "$schema",
  "$id",
  "$ref",
  "$defs",
  "title",
  "description",
  "type",
  "const",
  "enum",
  "properties",
  "required",
  "additionalProperties",
  "items",
  "minItems",
  "maxItems",
  "minLength",
  "maxLength",
  "pattern",
  "minimum",
  "maximum",
  "x-hint",
]);

export interface SchemaIssue {
  /** JSON Pointer of the value the issue is about. */
  pointer: string;
  /** For an unknown or missing field: the field name. */
  field?: string;
  keyword: string;
  message: string;
  hint?: string;
}

/** Throws if the schema uses a keyword this validator does not implement, or a $ref it cannot resolve. */
export function assertSupported(schema: JsonSchema, root: JsonSchema = schema, at = "#"): void {
  for (const key of Object.keys(schema)) {
    if (!SUPPORTED.has(key)) throw new Error(`Unsupported JSON Schema keyword "${key}" at ${at}.`);
  }
  if (schema.$ref) resolveRef(root, schema.$ref);
  if (schema.pattern) new RegExp(schema.pattern, "u");
  for (const [name, sub] of Object.entries(schema.$defs ?? {})) {
    assertSupported(sub, root, `${at}/$defs/${name}`);
  }
  for (const [name, sub] of Object.entries(schema.properties ?? {})) {
    assertSupported(sub, root, `${at}/properties/${name}`);
  }
  if (schema.items) assertSupported(schema.items, root, `${at}/items`);
  if (typeof schema.additionalProperties === "object") {
    assertSupported(schema.additionalProperties, root, `${at}/additionalProperties`);
  }
}

function resolveRef(root: JsonSchema, ref: string): JsonSchema {
  const match = /^#\/\$defs\/([^/]+)$/.exec(ref);
  const target = match ? root.$defs?.[match[1]!] : undefined;
  if (!target)
    throw new Error(`Cannot resolve $ref "${ref}" (only "#/$defs/<name>" is supported).`);
  return target;
}

export function typeOf(value: JsonValue): JsonType {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value as "string" | "boolean" | "object";
}

const TYPE_WORDS: Record<JsonType, string> = {
  object: "an object { … }",
  array: "a list [ … ]",
  string: "text in double quotes",
  integer: "a whole number",
  number: "a number",
  boolean: "true or false",
  null: "null",
};

function matchesType(value: JsonValue, type: JsonType): boolean {
  const actual = typeOf(value);
  return actual === type || (type === "number" && actual === "integer");
}

const show = (value: JsonValue) => JSON.stringify(value);

/** Length in characters as a person counts them (code points, not UTF-16 units). */
const textLength = (text: string) => [...text].length;

/** Every way `value` breaks `schema`. Empty when the value is valid. */
export function validate(
  value: JsonValue,
  schema: JsonSchema,
  root: JsonSchema = schema,
  pointer = "",
): SchemaIssue[] {
  if (schema.$ref) return validate(value, resolveRef(root, schema.$ref), root, pointer);
  const issues: SchemaIssue[] = [];
  const hint = schema["x-hint"];
  const issue = (keyword: string, message: string, extra: Partial<SchemaIssue> = {}) =>
    issues.push({ pointer, keyword, message, ...(hint ? { hint } : {}), ...extra });

  if (schema.type !== undefined) {
    const types = typeof schema.type === "string" ? [schema.type] : schema.type;
    if (!types.some((type) => matchesType(value, type))) {
      issue(
        "type",
        `must be ${types.map((type) => TYPE_WORDS[type]).join(" or ")}, but is ${TYPE_WORDS[typeOf(value)]}`,
      );
      // Nothing else about a value of the wrong type is worth reporting.
      return issues;
    }
  }
  if (schema.const !== undefined && show(value) !== show(schema.const)) {
    issue("const", `must be ${show(schema.const)}, but is ${show(value)}`);
  }
  if (schema.enum && !schema.enum.some((option) => show(option) === show(value))) {
    issue("enum", `must be one of ${schema.enum.map(show).join(", ")}, but is ${show(value)}`);
  }

  if (typeof value === "string") {
    const length = textLength(value);
    if (schema.minLength !== undefined && length < schema.minLength) {
      issue(
        "minLength",
        schema.minLength === 1
          ? "must not be empty"
          : `must be at least ${schema.minLength} characters long`,
      );
    }
    if (schema.maxLength !== undefined && length > schema.maxLength) {
      issue("maxLength", `is ${length} characters long; the limit is ${schema.maxLength}`);
    }
    if (schema.pattern !== undefined && !new RegExp(schema.pattern, "u").test(value)) {
      issue("pattern", `${show(value)} does not have the expected form (${schema.pattern})`);
    }
  }

  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) {
      issue("minimum", `must be at least ${schema.minimum}`);
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      issue("maximum", `must be at most ${schema.maximum}`);
    }
  }

  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      issue(
        "minItems",
        `must have at least ${schema.minItems} ${schema.minItems === 1 ? "item" : "items"}, but has ${value.length}`,
      );
    }
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      issue("maxItems", `has ${value.length} items; the limit is ${schema.maxItems}`);
    }
    if (schema.items) {
      value.forEach((item, i) =>
        issues.push(...validate(item, schema.items!, root, `${pointer}/${i}`)),
      );
    }
  }

  if (typeOf(value) === "object") {
    const object = value as { [key: string]: JsonValue };
    for (const field of schema.required ?? []) {
      if (!Object.hasOwn(object, field))
        issue("required", `is missing the required field "${field}"`, { field });
    }
    const known = schema.properties ?? {};
    for (const key of Object.keys(object)) {
      const child = `${pointer}/${pointerToken(key)}`;
      const sub = Object.hasOwn(known, key) ? known[key] : undefined;
      if (sub) issues.push(...validate(object[key]!, sub, root, child));
      else if (schema.additionalProperties === false) {
        const expected = Object.keys(known)
          .map((name) => `"${name}"`)
          .join(", ");
        issues.push({
          pointer: child,
          field: key,
          keyword: "additionalProperties",
          message: `unknown field "${key}"${expected ? `; allowed here: ${expected}` : ""}`,
        });
      } else if (typeof schema.additionalProperties === "object") {
        issues.push(...validate(object[key]!, schema.additionalProperties, root, child));
      }
    }
  }
  return issues;
}
