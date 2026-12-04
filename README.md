# opencode-mermaid

OpenCode V2 plugin that renders Mermaid diagrams **inline in chat** as SVG images via the `render_mermaid` tool. No external browser tab and no ASCII approximations.

This fork ports the original V1 plugin to the OpenCode V2 plugin API.

---

## Requirements

- OpenCode V2 (tested against `2.3.0`)
- Node.js 22.18 or newer for development

The plugin performs local rendering only. It requires no API keys, environment variables, or network access at runtime.

---

## Install

Install into OpenCode's global config directory:

```bash
cd ~/.config/opencode
npm install /path/to/opencode-mermaid
```

Or, when installing from Git:

```bash
cd ~/.config/opencode
npm install github:tnichols217/opencode-mermaid
```

Add the plugin to `~/.config/opencode/opencode.jsonc`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["@goupdate3/opencode-mermaid"],
}
```

OpenCode watches its configuration and reloads plugins automatically. Use `/reload` if you want to force a reload.

If you previously followed the V1 instructions, remove the old custom tool file `~/.config/opencode/tools/mermaid_diagram.ts`. The V2 plugin registers `render_mermaid` itself.

---

## Usage

Ask for a diagram. The model calls `render_mermaid` with the Mermaid source, and the tool returns markdown containing an inline SVG image plus a collapsible source view.

Supported diagram types:

| Type      | Syntax                                                     | Supported |
| --------- | ---------------------------------------------------------- | --------- |
| Flowchart | `graph TD`, `flowchart LR`, `flowchart RL`, `flowchart BT` | Yes       |
| Sequence  | `sequenceDiagram`                                          | Yes       |
| Class     | `classDiagram`                                             | Yes       |
| State     | `stateDiagram-v2`                                          | Yes       |
| ER        | `erDiagram`                                                | Yes       |
| Pie/Gantt | `pie`, `gantt`                                             | No        |

Unsupported or invalid diagrams fall back to the original fenced Mermaid block.

---

## How it works

```text
Model calls render_mermaid(code)
        |
        v
beautiful-mermaid renders the diagram to SVG
        |
        v
SVG becomes a base64 markdown image
        |
        v
The tool returns the image plus a collapsible source block
```

The V2 plugin registers two things during `setup`:

- A `context` session hook that tells the model to use `render_mermaid` instead of raw Mermaid fences.
- A `render_mermaid` tool through `ctx.tool.transform`.

---

## Security

- Zero network requests during rendering.
- No external CDN.
- SVG is embedded as a data URL.
- Source code is HTML-escaped before being placed in the collapsible block.

---

## Development

With Nix:

```bash
nix develop
npm ci
npm test
npm run typecheck
npm run build
```

Build and run all flake checks:

```bash
nix build
nix flake check
```

Without Nix:

```bash
npm ci
npm test
npm run build
```

The package is built with `tsup`. `dist/` is committed so Git and local installs work without a separate build step.

---

## Changes from 0.1.x

- Upgraded from the V1 `@opencode-ai/plugin` function export to the V2 `@opencode/plugin` `Plugin.define` API.
- Replaced the V1 `tool()` map with a `ctx.tool.transform` registration.
- Replaced `experimental.chat.system.transform` with the V2 `ctx.session.hook("context")` hook.
- Removed the legacy `./tool` export; configure the package through `plugins` instead.
- Added a Nix flake, reproducible npm lockfile, typechecking, and Node-based tests.

---

MIT. Built on [beautiful-mermaid](https://github.com/lukilabs/beautiful-mermaid).
