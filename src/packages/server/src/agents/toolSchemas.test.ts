import { ok, strictEqual } from "node:assert";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { SessionMemory } from "../memory/SessionMemory.ts";
import { createCanvasTools } from "./tools/canvasTools.ts";
import { createHintTools } from "./tools/hintTools.ts";

type JsonSchema = { description?: string; properties?: Record<string, JsonSchema>; items?: JsonSchema };

/** The input schemas a model is shown for `server`'s tools, by tool name, as an MCP client lists them. */
async function listedSchemas(server: ReturnType<typeof createCanvasTools>): Promise<Record<string, JsonSchema>> {
  const [serverSide, clientSide] = InMemoryTransport.createLinkedPair();
  await server.instance.connect(serverSide);
  const client = new Client({ name: "tool-schemas-test", version: "0" });
  await client.connect(clientSide);
  try {
    const { tools } = await client.listTools();
    return Object.fromEntries(tools.map((tool) => [tool.name, tool.inputSchema as JsonSchema]));
  } finally {
    await client.close();
  }
}

/** The schema at `path` under `schema`: a name is a property, and `[]` is an array's items. */
function at(schema: JsonSchema, path: string): JsonSchema | undefined {
  let here: JsonSchema | undefined = schema;
  for (const step of path.split(".")) {
    const list = step.endsWith("[]");
    here = here?.properties?.[list ? step.slice(0, -2) : step];
    if (list) here = here?.items;
  }
  return here;
}

// No handler runs when the tools are only listed, so the memory is never touched.
const memory = {} as SessionMemory;

// Each field below carries a `.describe()` in its tool's source, and that text is the model's only
// guidance for filling the field in. The Agent SDK turns the zod shape into this schema with a zod
// of its own, and one that does not share the installed zod's registry drops every description
// while the types and the rest of the schema stay as they were.

test("update_canvas keeps the description of each field its source describes", async () => {
  const schema = (await listedSchemas(createCanvasTools(memory))).update_canvas;
  ok(schema, "update_canvas is not listed");
  const described = [
    "stickies[].id",
    "stickies[].kind",
    "stickies[].text",
    "stickies[].sourceChunkIds",
    "stickies[].order",
    "stickies[].links",
    "stickies[].links[].toId",
    "boundedContexts[].id",
    "boundedContexts[].purpose",
    "boundedContexts[].inboundCommunication",
    "boundedContexts[].outboundCommunication",
    "hotspots[].id",
  ];
  for (const path of described) {
    const description = at(schema, path)?.description;
    ok(typeof description === "string" && description.length > 0, `${path} has no description`);
  }
  strictEqual(at(schema, "stickies[].id")?.description, "stable kebab-case id, e.g. 'order-placed'");
});

test("suggest_hints keeps the description of each field its source describes", async () => {
  const schema = (await listedSchemas(createHintTools(memory))).suggest_hints;
  ok(schema, "suggest_hints is not listed");
  for (const path of ["hints[].id", "hints[].kind", "hints[].text", "hints[].prompt", "hints[].targetId", "hints[].sourceChunkIds"]) {
    const description = at(schema, path)?.description;
    ok(typeof description === "string" && description.length > 0, `${path} has no description`);
  }
});
