# opencode-mermaid

OpenCode V2 plugin that renders fenced `mermaid` code blocks **inline in the terminal**. No tool call, no base64 data URL, and no separate browser tab.

The model writes a normal Mermaid block:

````markdown
```mermaid
graph TD
  A --> B
```
````

The TUI plugin detects the `mermaid` language and replaces the block with a rendered diagram.

---

## Requirements

- OpenCode V2 (tested against `2.3.0`)
- A terminal with Kitty graphics or SIXEL for SVG mode
- Node.js 22.18 or newer for development

ASCII mode works in any terminal and needs no special graphics support. The plugin performs local rendering only and requires no API keys or network access at runtime.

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

If you previously followed the old V1 instructions, remove the custom tool file `~/.config/opencode/tools/mermaid_diagram.ts`. No tool file is needed anymore.

---

## Render modes

The plugin supports both SVG terminal graphics and portable ASCII/Unicode text.

| Mode    | Behavior                                                               |
| ------- | ---------------------------------------------------------------------- |
| `auto`  | Use SVG graphics when the terminal supports Kitty or SIXEL, else ASCII |
| `svg`   | Rasterize the Mermaid SVG and show it with terminal graphics           |
| `ascii` | Render as Unicode box drawing (or pure ASCII with `useAscii`)          |

The default is `auto`. If rasterization or graphics support is unavailable, the plugin keeps the ASCII rendering visible.

### Configure the default mode

Use the object form in `opencode.jsonc`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    {
      "package": "/home/tev/Documents/projects/opencode-mermaid",
      "options": {
        "renderMode": "auto",
      },
    },
  ],
}
```

Available options:

| Option             | Type                         | Default | Purpose                                       |
| ------------------ | ---------------------------- | ------- | --------------------------------------------- |
| `renderMode`       | `"auto" \| "svg" \| "ascii"` | `auto`  | Select SVG graphics or ASCII rendering        |
| `useAscii`         | `boolean`                    | `false` | Use pure ASCII instead of Unicode box drawing |
| `paddingX`         | `number`                     | `5`     | Horizontal spacing for ASCII diagrams         |
| `paddingY`         | `number`                     | `5`     | Vertical spacing for ASCII diagrams           |
| `boxBorderPadding` | `number`                     | `1`     | Padding inside ASCII node boxes               |
| `svgWidth`         | `number`                     | `1600`  | Raster width before terminal scaling          |
| `color`            | CSS color string             | theme   | Diagram foreground color                      |

### Change the mode at runtime

Run the command palette or slash command:

```text
/mermaid-render-mode
```

The selection is persisted in plugin storage and overrides the configured default until changed back to **Use configured default**.

---

## Supported diagrams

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

````text
Model writes a ```mermaid block
        |
        v
Server plugin tells the model to use fenced Mermaid blocks
        |
        v
TUI plugin registers a Markdown code block renderer for "mermaid"
        |
        +--> ASCII mode: beautiful-mermaid renders Unicode/ASCII text
        |
        +--> SVG mode: beautiful-mermaid renders SVG
                       -> Resvg rasterizes it to PNG
                       -> OpenTUI displays it with Kitty graphics or SIXEL
````

The plugin no longer registers a `render_mermaid` tool.

---

## Security

- Zero network requests during rendering.
- No external CDN.
- No base64 data URLs in messages.
- SVG is rasterized locally with a bundled Inter font.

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

## Changes from 0.2.x

- Removed the `render_mermaid` tool and the base64 image response.
- Added a TUI Markdown code block renderer for fenced `mermaid` blocks.
- Added SVG terminal rendering via Resvg and OpenTUI image graphics.
- Added ASCII/Unicode rendering and automatic fallback.
- Added the `renderMode` setting and `/mermaid-render-mode` command.

---

MIT. Built on [beautiful-mermaid](https://github.com/lukilabs/beautiful-mermaid).
