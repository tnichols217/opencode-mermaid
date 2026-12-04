import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MERMAID_TOOL,
  MERMAID_TOOL_NAME,
  MermaidInlinePlugin,
  renderAllBlocks,
  renderSingleBlock,
  SYSTEM_PROMPT,
  svgToImage,
} from "./index.ts";

// ─── svgToImage ─────────────────────────────────────────────────────────────

describe("svgToImage", () => {
  it("produces a markdown image with base64 data URL for small SVGs", () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>';
    const result = svgToImage(svg);

    assert.ok(
      result.startsWith("![Mermaid diagram](data:image/svg+xml;base64,"),
    );
    assert.ok(result.endsWith(")"));
  });

  it("returns valid base64 that decodes back to original SVG", () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><circle r="5"/></svg>';
    const result = svgToImage(svg);

    const b64 = result.slice(
      "![Mermaid diagram](data:image/svg+xml;base64,".length,
      -1,
    );
    const decoded = Buffer.from(b64, "base64").toString("utf-8");
    assert.equal(decoded, svg);
  });

  it("handles non-ASCII (Cyrillic) characters in the SVG", () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg">Клиент</svg>';
    const result = svgToImage(svg);

    const b64 = result.slice(
      "![Mermaid diagram](data:image/svg+xml;base64,".length,
      -1,
    );
    const decoded = Buffer.from(b64, "base64").toString("utf-8");
    assert.equal(decoded, svg);
  });
});

// ─── renderSingleBlock ──────────────────────────────────────────────────────

describe("renderSingleBlock", () => {
  it("renders a flowchart to SVG image + source details", async () => {
    const result = await renderSingleBlock("graph TD\n  A --> B");

    assert.ok(result.includes("![Mermaid diagram](data:image/svg+xml;base64,"));
    assert.ok(result.includes("<details>"));
    assert.ok(result.includes("<summary>📝 Mermaid source</summary>"));
    assert.ok(result.includes("<pre>"));
    assert.ok(result.includes("</pre>"));
    assert.ok(result.includes("</details>"));
    assert.ok(result.includes("graph TD"));
  });

  it("renders a sequence diagram", async () => {
    const result = await renderSingleBlock(
      "sequenceDiagram\n  Alice->>Bob: Hello",
    );
    assert.ok(result.includes("![Mermaid diagram](data:image/svg+xml;base64,"));
    assert.ok(result.includes("Alice-&gt;&gt;Bob"));
  });

  it("renders a class diagram", async () => {
    const result = await renderSingleBlock(
      "classDiagram\n  class Animal {\n    +run()\n  }",
    );
    assert.ok(result.includes("![Mermaid diagram]"));
  });

  it("renders an ER diagram", async () => {
    const result = await renderSingleBlock(
      "erDiagram\n  CUSTOMER ||--o{ ORDER : places",
    );
    assert.ok(result.includes("![Mermaid diagram]"));
  });

  it("renders a state diagram", async () => {
    const result = await renderSingleBlock(
      "stateDiagram-v2\n  [*] --> Active\n  Active --> [*]",
    );
    assert.ok(result.includes("![Mermaid diagram]"));
  });

  it("falls back for pie charts (unsupported in beautiful-mermaid v0.1)", async () => {
    const code = 'pie\n  "Dogs" : 40\n  "Cats" : 60';
    const result = await renderSingleBlock(code);
    // v0.1.3 doesn't support pie — falls back to original block
    assert.ok(result.includes("```mermaid"));
  });

  it("falls back for gantt charts (unsupported in beautiful-mermaid v0.1)", async () => {
    const code =
      "gantt\n  title My Project\n  dateFormat YYYY-MM-DD\n  section A\n  Task1 :a1, 2024-01-01, 30d";
    const result = await renderSingleBlock(code);
    // v0.1.3 doesn't support gantt — falls back to original block
    assert.ok(result.includes("```mermaid"));
  });

  it("falls back to original block on invalid syntax", async () => {
    const code = "this is not valid mermaid at all";
    const result = await renderSingleBlock(code);
    assert.equal(result, "```mermaid\n" + code + "\n```");
    assert.ok(!result.includes("![Mermaid diagram]"));
  });

  it("escapes HTML in source view", async () => {
    const result = await renderSingleBlock("graph TD\n  A -->|<script>| B");
    assert.ok(result.includes("&lt;script&gt;"));
    assert.ok(!result.includes("<script>"));
  });

  it("escapes ampersands in source view", async () => {
    const result = await renderSingleBlock("graph TD\n  A -->|a & b| B");
    assert.ok(result.includes("a &amp; b"));
  });
});

// ─── renderAllBlocks ────────────────────────────────────────────────────────

describe("renderAllBlocks", () => {
  it("replaces a single mermaid block in text", async () => {
    const input =
      "Here is a diagram:\n\n```mermaid\ngraph TD\n  A --> B\n```\n\nMore text.";
    const result = await renderAllBlocks(input);

    assert.ok(!result.includes("```mermaid"));
    assert.ok(result.includes("![Mermaid diagram]"));
    assert.ok(result.includes("<details>"));
    assert.ok(result.includes("Here is a diagram:"));
    assert.ok(result.includes("More text."));
  });

  it("replaces multiple mermaid blocks", async () => {
    const input = [
      "```mermaid",
      "graph TD",
      "  A --> B",
      "```",
      "",
      "Some text",
      "",
      "```mermaid",
      "sequenceDiagram",
      "  Alice->>Bob: Hi",
      "```",
    ].join("\n");

    const result = await renderAllBlocks(input);

    const imageMatches = [...result.matchAll(/!\[Mermaid diagram\]/g)];
    assert.equal(imageMatches.length, 2);

    const detailsMatches = [...result.matchAll(/<details>/g)];
    assert.equal(detailsMatches.length, 2);
  });

  it("passes through text without mermaid blocks unchanged", async () => {
    const input =
      "Just some text with `code` and **bold**.\n\n```typescript\nconst x = 1;\n```";
    const result = await renderAllBlocks(input);
    assert.equal(result, input);
  });

  it("does not affect non-mermaid code blocks", async () => {
    const input = [
      "```typescript",
      "const x: number = 42;",
      "```",
      "",
      "```mermaid",
      "graph TD",
      "  A --> B",
      "```",
      "",
      "```python",
      "print('hello')",
      "```",
    ].join("\n");

    const result = await renderAllBlocks(input);

    assert.ok(result.includes("```typescript"));
    assert.ok(result.includes("const x: number = 42;"));
    assert.ok(result.includes("```python"));
    assert.ok(result.includes("print('hello')"));
    assert.ok(!result.includes("```mermaid"));
  });

  it("handles mixed valid and invalid mermaid blocks", async () => {
    const input = [
      "```mermaid",
      "graph TD",
      "  A --> B",
      "```",
      "",
      "```mermaid",
      "not valid syntax !!!",
      "```",
    ].join("\n");

    const result = await renderAllBlocks(input);
    assert.ok(result.includes("![Mermaid diagram]"));
    assert.ok(result.includes("```mermaid"));
  });

  it("handles Windows line endings (CRLF)", async () => {
    const input = "```mermaid\r\ngraph TD\r\n  A --> B\r\n```";
    const result = await renderAllBlocks(input);
    assert.ok(result.includes("![Mermaid diagram]"));
  });
});

// ─── Edge cases ─────────────────────────────────────────────────────────────

describe("edge cases", () => {
  it("handles empty mermaid block", async () => {
    const result = await renderAllBlocks("```mermaid\n```");
    assert.ok(result.includes("```"));
  });

  it("handles whitespace-only mermaid block", async () => {
    const result = await renderAllBlocks("```mermaid\n   \n```");
    assert.ok(result.includes("```"));
  });

  it("falls back to original for comment-only blocks (unsupported in v0.1)", async () => {
    const result = await renderAllBlocks("```mermaid\n%% just a comment\n```");
    // v0.1 treats comment-only as invalid — falls back to original
    assert.ok(result.includes("```mermaid"));
  });
});

// ─── Integration tests ──────────────────────────────────────────────────────

describe("integration", () => {
  it("renders a full conversation snippet with mermaid in the middle", async () => {
    const input = [
      "I'll design the architecture for you.",
      "",
      "```mermaid",
      "graph TD",
      "  A[Client] --> B[API]",
      "  B --> C[(Database)]",
      "```",
      "",
      "The client communicates with the API which persists to the database.",
    ].join("\n");

    const result = await renderAllBlocks(input);

    assert.ok(!result.includes("```mermaid"));
    assert.ok(result.includes("![Mermaid diagram](data:image/svg+xml;base64,"));
    assert.ok(result.includes("Client"));
    assert.ok(result.includes("Database"));
    assert.ok(result.includes("I'll design the architecture"));
    assert.ok(result.includes("The client communicates"));
  });

  it("produces a complete snippet with valid HTML <details> structure", async () => {
    const result = await renderSingleBlock("graph TD\n  A --> B");
    const lines = result.split("\n");

    assert.ok(lines[0].startsWith("![Mermaid diagram]"));

    const detailsOpen = lines.findIndex((l) => l.trim() === "<details>");
    const detailsClose = lines.findIndex((l) => l.trim() === "</details>");
    assert.ok(detailsOpen > 0);
    assert.ok(detailsClose > detailsOpen);
  });
});

// ─── V2 plugin and tool tests ───────────────────────────────────────────────

describe("V2 plugin", () => {
  it("exports a default definition with an id and setup function", () => {
    assert.equal(MermaidInlinePlugin.id, "io.github.goupdate.opencode-mermaid");
    assert.equal(typeof MermaidInlinePlugin.setup, "function");
  });

  it("registers the system prompt and render_mermaid tool during setup", async () => {
    let contextHook: ((event: { system: unknown[] }) => void) | undefined;
    let toolEditor: { add: (tool: unknown) => void } | undefined;
    let addedTool: typeof MERMAID_TOOL | undefined;

    const ctx = {
      session: {
        hook: async (
          name: string,
          callback: (event: { system: unknown[] }) => void,
        ) => {
          assert.equal(name, "context");
          contextHook = callback;
        },
      },
      tool: {
        transform: async (callback: (editor: typeof toolEditor) => void) => {
          toolEditor = {
            add: (tool) => {
              addedTool = tool as typeof MERMAID_TOOL;
            },
          };
          callback(toolEditor);
        },
      },
    };

    await MermaidInlinePlugin.setup(ctx as never);

    assert.ok(contextHook);
    const system: unknown[] = [];
    contextHook({ system });
    assert.deepEqual(system, [{ type: "text", text: SYSTEM_PROMPT }]);

    assert.ok(toolEditor);
    assert.ok(addedTool);
    assert.equal(addedTool.name, MERMAID_TOOL_NAME);
  });
});

describe("tool", () => {
  it("has description and a code input property", () => {
    assert.equal(typeof MERMAID_TOOL.description, "string");
    assert.ok("code" in MERMAID_TOOL.input.properties);
  });

  it("execute returns markdown content for valid mermaid", async () => {
    const result = await MERMAID_TOOL.execute({
      code: "graph TD\n  A[Tester] --> B[Works]",
    });
    assert.equal(typeof result.content, "string");
    assert.ok(result.content.startsWith("![Mermaid diagram]"));
    assert.ok(result.content.includes("<details>"));
  });

  it("execute handles invalid mermaid gracefully", async () => {
    const code = "not valid syntax !!!@@@";
    const result = await MERMAID_TOOL.execute({ code });
    assert.equal(result.content, "```mermaid\n" + code + "\n```");
  });
});
