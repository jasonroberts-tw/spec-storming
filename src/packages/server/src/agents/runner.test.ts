import { deepStrictEqual, strictEqual } from "node:assert";
import { test } from "node:test";
import { buildQueryOptions } from "./runner.ts";

const caller = {
  systemPrompt: "You maintain a canvas.",
  options: { model: "claude-sonnet-5", mcpServers: {}, allowedTools: ["mcp__canvas__update_canvas"] },
};

test("a run uses only the MCP servers its caller passes", () => {
  // Reproduces ss-dc0: without this option the SDK also attaches the MCP servers of whatever
  // account the machine is signed in to, such as a developer's claude.ai connectors, and every
  // request past the first carries their tool definitions.
  const options = buildQueryOptions(caller, new AbortController());
  strictEqual(options.strictMcpConfig, true);
});

test("a run loads no settings file and no built-in tool, and denies what it does not allow", () => {
  const options = buildQueryOptions(caller, new AbortController());
  deepStrictEqual(options.settingSources, []);
  deepStrictEqual(options.tools, []);
  strictEqual(options.permissionMode, "dontAsk");
});

test("a run keeps the caller's own options", () => {
  const abort = new AbortController();
  const options = buildQueryOptions({ ...caller, onText: () => {} }, abort);
  strictEqual(options.systemPrompt, caller.systemPrompt);
  strictEqual(options.model, "claude-sonnet-5");
  deepStrictEqual(options.allowedTools, ["mcp__canvas__update_canvas"]);
  strictEqual(options.abortController, abort);
  strictEqual(options.includePartialMessages, true);
});

test("a caller cannot switch the isolation off", () => {
  const options = buildQueryOptions(
    {
      ...caller,
      options: {
        ...caller.options,
        settingSources: ["user", "project"],
        tools: ["Bash"],
        permissionMode: "bypassPermissions",
        strictMcpConfig: false,
      },
    },
    new AbortController(),
  );
  deepStrictEqual(options.settingSources, []);
  deepStrictEqual(options.tools, []);
  strictEqual(options.permissionMode, "dontAsk");
  strictEqual(options.strictMcpConfig, true);
});
