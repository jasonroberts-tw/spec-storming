import { deepStrictEqual, strictEqual } from "node:assert";
import { test } from "node:test";
import { ingestChunkSchema, isIsoTimestamp } from "./chunkSchema.ts";

/** The 400 message the route would send for `body`, or null when it takes the body. */
function refusal(body: unknown): string | null {
  const parsed = ingestChunkSchema.safeParse(body);
  return parsed.success ? null : parsed.error.issues.map((issue) => issue.message).join("; ");
}

test("a timestamp is taken with Z or an offset, with or without seconds", () => {
  const taken = [
    "2026-01-01T10:00:00Z",
    "2026-01-01T10:00:00.123Z",
    "2026-01-01T10:00:00+02:00",
    "2026-01-01T10:00:00-05:30",
    // The two shapes zod 4's datetime({ offset: true }) refuses and the route took under zod 3.
    "2026-01-01T10:00:00+0200",
    "2026-01-01T10:00Z",
    "2026-01-01T10:00+0200",
    "2024-02-29T23:59:59Z",
    "2000-02-29T00:00Z",
  ];
  for (const value of taken) strictEqual(isIsoTimestamp(value), true, value);
});

test("a timestamp is refused without a zone, off the calendar or out of shape", () => {
  const refused = [
    "2026-01-01T10:00:00",
    "2026-01-01T10:00:00+02",
    "2026-01-01T10:00:00z",
    "2026-01-01 10:00:00Z",
    "2026-01-01",
    "2026-02-29T10:00:00Z",
    "1900-02-29T10:00:00Z",
    "2026-04-31T10:00:00Z",
    "2026-13-01T10:00:00Z",
    "2026-01-00T10:00:00Z",
    "2026-01-01T24:00:00Z",
    "2026-01-01T10:60:00Z",
    "2026-01-01T10:00:60Z",
    "2026-01-01T10:00:00.Z",
    " 2026-01-01T10:00:00Z",
    "2026-01-01T10:00:00Z ",
    "",
    "nope",
  ];
  for (const value of refused) strictEqual(isIsoTimestamp(value), false, value);
});

test("a chunk is taken with a speaker and a text, trimmed, and its timestamp kept", () => {
  deepStrictEqual(ingestChunkSchema.parse({ speaker: " Ana ", text: " Order placed. " }), {
    speaker: "Ana",
    text: "Order placed.",
  });
  deepStrictEqual(
    ingestChunkSchema.parse({ speaker: "Ana", text: "Shipped.", ts: "2026-01-01T10:00:00+0200" }),
    { speaker: "Ana", text: "Shipped.", ts: "2026-01-01T10:00:00+0200" },
  );
  deepStrictEqual(ingestChunkSchema.parse({ speaker: "Ana", text: "Paid.", note: "dropped" }), {
    speaker: "Ana",
    text: "Paid.",
  });
});

test("a chunk is refused with the message the route sets", () => {
  strictEqual(refusal({ speaker: " ", text: "x" }), "speaker required");
  strictEqual(refusal({ speaker: "Ana", text: "" }), "text required");
  strictEqual(refusal({ speaker: "", text: " " }), "speaker required; text required");
  strictEqual(refusal({ speaker: "Ana", text: "x", ts: "nope" }), "Invalid datetime");
  strictEqual(refusal({ speaker: "Ana", text: "x", ts: "2026-01-01T10:00:00" }), "Invalid datetime");
});

test("a chunk is refused when a field is missing or the body is no object", () => {
  // zod writes these messages, and their wording moves with its version, so only the refusal is held.
  for (const body of [{}, { speaker: "Ana" }, { text: "x" }, { speaker: 1, text: "x" }, null, "x", []]) {
    strictEqual(typeof refusal(body), "string", JSON.stringify(body));
  }
  strictEqual(typeof refusal({ speaker: "Ana", text: "x", ts: 5 }), "string");
});
