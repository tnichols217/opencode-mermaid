import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import { MERMAID_INSTRUCTION, MermaidInlinePlugin } from "./index.ts";
import { renderMermaidAsciiBlock, renderMermaidPng } from "./render.ts";

describe("server plugin", () => {
  it("exports a V2 definition with an id and setup function", () => {
    assert.equal(MermaidInlinePlugin.id, "io.github.goupdate.opencode-mermaid");
    assert.equal(typeof MermaidInlinePlugin.setup, "function");
  });

  it("asks the model to emit fenced mermaid blocks instead of calling a tool", async () => {
    let contextHook: ((event: { system: unknown[] }) => void) | undefined;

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
    };

    await MermaidInlinePlugin.setup(ctx as never);

    assert.ok(contextHook);
    const system: unknown[] = [];
    contextHook({ system });
    assert.deepEqual(system, [{ type: "text", text: MERMAID_INSTRUCTION }]);
    assert.ok(MERMAID_INSTRUCTION.includes("```mermaid"));
    assert.ok(
      MERMAID_INSTRUCTION.includes("Do not call a separate diagram tool"),
    );
  });
});

describe("ASCII rendering", () => {
  it("renders a flowchart with Unicode box drawing", () => {
    const result = renderMermaidAsciiBlock("graph LR\n  A --> B --> C");

    assert.ok(result.includes("A"));
    assert.ok(result.includes("B"));
    assert.ok(result.includes("C"));
    assert.ok(result.includes("─"));
  });

  it("renders ASCII characters when requested", () => {
    const result = renderMermaidAsciiBlock("graph LR\n  A --> B", {
      useAscii: true,
    });

    assert.ok(result.includes("+"));
    assert.ok(result.includes("-"));
    assert.ok(!result.includes("─"));
  });

  it("renders a sequence diagram", () => {
    const result = renderMermaidAsciiBlock(
      "sequenceDiagram\n  Alice->>Bob: Hello\n  Bob->>Alice: Hi",
    );

    assert.ok(result.includes("Alice"));
    assert.ok(result.includes("Bob"));
  });
});

describe("SVG rasterization", () => {
  it("renders a flowchart to a PNG", async () => {
    const png = await renderMermaidPng("graph TD\n  A --> B", {
      bg: "#ffffff",
      fg: "#24292f",
      width: 800,
    });

    assert.ok(png.length > 100);
    assert.equal(
      Buffer.from(png.slice(0, 8)).toString("hex"),
      "89504e470d0a1a0a",
    );
  });
});

describe("resvg panic containment", () => {
  it("returns a catchable error instead of aborting the process", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="700 0 300 200">
  <defs>
    <clipPath id="brd"><rect x="0" y="0" width="300" height="200"/><rect x="700" y="0" width="300" height="200"/></clipPath>
    <clipPath id="cL"><rect x="50" y="50" width="150" height="60"/></clipPath>
    <clipPath id="cR"><rect x="750" y="50" width="150" height="60"/></clipPath>
  </defs>
  <g clip-path="url(#brd)">
    <g clip-path="url(#cL)"><text x="55" y="95" font-size="40" font-family="Inter">Left</text></g>
    <g clip-path="url(#cR)"><text x="755" y="95" font-size="40" font-family="Inter">Right</text></g>
  </g>
</svg>`;

    try {
      new Resvg(svg, {
        fitTo: { mode: "width", value: 600 },
        font: {
          loadSystemFonts: false,
          fontFiles: [
            fileURLToPath(new URL("./fonts/Inter.ttf", import.meta.url)),
          ],
          defaultFontFamily: "Inter",
        },
      }).render();
    } catch (error) {
      assert.match(String(error), /resvg panic/i);
    }
  });
});
