// index.ts
import { Plugin } from "@opencode/plugin";
var MERMAID_INSTRUCTION = [
  "Mermaid diagrams render inline automatically in the OpenCode terminal.",
  "When you need a diagram, write a fenced code block with the mermaid language tag.",
  "Do not call a separate diagram tool and do not wrap Mermaid in an image or data URL.",
  "Example:",
  "```mermaid",
  "graph TD",
  "  A --> B",
  "```",
  "Supported types: flowchart (graph TD/LR/RL/BT), sequenceDiagram,",
  "classDiagram, stateDiagram-v2, erDiagram.",
  "NOT supported by the local renderer: pie, gantt, mindmap, timeline, gitGraph."
].join("\n");
var MermaidInlinePlugin = Plugin.define({
  id: "io.github.goupdate.opencode-mermaid",
  async setup(ctx) {
    await ctx.session.hook("context", (event) => {
      event.system.push({ type: "text", text: MERMAID_INSTRUCTION });
    });
  }
});
var index_default = MermaidInlinePlugin;
export {
  MERMAID_INSTRUCTION,
  MermaidInlinePlugin,
  index_default as default
};
