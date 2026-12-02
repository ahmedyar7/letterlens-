import { describe, expect, it } from "vitest";
import { LETTER_TYPES, URGENCIES } from "@/types";
import { extractionJsonSchema, extractionSchema } from "./schema";

// LL-013: the cloud Schema and the on-device JSON Schema are written by hand for two APIs. Compare their shapes.
type Node = { type?: string; enum?: readonly string[]; properties?: Record<string, Node>; items?: Node };

/** Field paths with their type and enum, e.g. "deadlines[].dateIso: string". Ignores Firebase-only keys (nullable…). */
function shape(n: Node, path = ""): string[] {
  const here = `${path || "(root)"}: ${n.type}${n.enum ? ` [${[...n.enum].join(",")}]` : ""}`;
  const props = Object.entries(n.properties ?? {}).flatMap(([k, v]) => shape(v, path ? `${path}.${k}` : k));
  const items = n.items ? shape(n.items, `${path}[]`) : [];
  return [here, ...props, ...items].sort();
}

describe("extraction schemas (LL-013)", () => {
  it("cloud and on-device schemas describe the same fields, types and enums", () => {
    const cloud = JSON.parse(JSON.stringify(extractionSchema)) as Node;
    expect(shape(cloud)).toEqual(shape(extractionJsonSchema as unknown as Node));
  });

  it("use the shared LETTER_TYPES and URGENCIES lists", () => {
    expect(extractionJsonSchema.properties.letterType.enum).toEqual(LETTER_TYPES);
    expect(extractionJsonSchema.properties.urgency.enum).toEqual(URGENCIES);
  });
});
