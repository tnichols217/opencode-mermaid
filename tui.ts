import { Plugin } from "@opencode/plugin/tui";
import type { Context } from "@opencode/plugin/tui/context";
import {
  BoxRenderable,
  ImageRenderable,
  resolveImageRenderProtocol,
  TextRenderable,
} from "@opentui/core";
import { renderMermaidAsciiBlock, renderMermaidPng } from "./render.ts";

const LANGUAGE = "mermaid";
const RENDER_MODES = ["auto", "svg", "ascii"] as const;
type RenderMode = (typeof RENDER_MODES)[number];
type RenderModeChoice = RenderMode | "configured";

interface Settings {
  renderMode: RenderMode | null;
}

const RENDER_MODE_OPTIONS: ReadonlyArray<{
  title: string;
  value: RenderModeChoice;
  description: string;
}> = [
  {
    title: "Use configured default",
    value: "configured",
    description: "Follow the renderMode plugin option",
  },
  {
    title: "Automatic",
    value: "auto",
    description:
      "Use SVG graphics when the terminal supports them, otherwise ASCII",
  },
  {
    title: "SVG graphics",
    value: "svg",
    description:
      "Rasterize the Mermaid SVG and show it with Kitty graphics or SIXEL",
  },
  {
    title: "ASCII / Unicode",
    value: "ascii",
    description: "Render the diagram as portable terminal text",
  },
];

function positiveInteger(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : fallback;
}

function configuredMode(value: unknown): RenderMode {
  return typeof value === "string" && RENDER_MODES.includes(value as RenderMode)
    ? (value as RenderMode)
    : "auto";
}

function savedMode(value: unknown): RenderMode | null {
  return typeof value === "string" && RENDER_MODES.includes(value as RenderMode)
    ? (value as RenderMode)
    : null;
}

function modeTitle(mode: RenderMode): string {
  return (
    RENDER_MODE_OPTIONS.find((option) => option.value === mode)?.title ?? mode
  );
}

function colorString(value: unknown, fallback: string): string {
  if (typeof value === "string") return value;
  if (
    value &&
    typeof value === "object" &&
    "toInts" in value &&
    typeof value.toInts === "function"
  ) {
    const [r, g, b, a] = value.toInts() as [number, number, number, number];
    return a === 255
      ? `#${[r, g, b]
          .map((part) => part.toString(16).padStart(2, "0"))
          .join("")}`
      : `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
  }
  return fallback;
}

function hasKittyGraphics(context: Context): boolean {
  if (context.renderer.capabilities?.kitty_graphics) return true;

  const env = process.env;
  return Boolean(
    env.KITTY_WINDOW_ID ||
    env.KITTY_PID ||
    env.TERM_PROGRAM === "kitty" ||
    env.TERM?.includes("kitty"),
  );
}

function supportsGraphics(context: Context): boolean {
  if (hasKittyGraphics(context)) return true;

  const renderer = context.renderer;
  const hasResolution =
    (renderer.terminalWidth ?? 0) > 0 &&
    (renderer.terminalHeight ?? 0) > 0 &&
    Boolean(
      renderer.resolution &&
      renderer.resolution.width > 0 &&
      renderer.resolution.height > 0,
    );

  return (
    resolveImageRenderProtocol("auto", renderer.capabilities, hasResolution) !==
    "blocks"
  );
}

interface MermaidSvgBlockOptions {
  code: string;
  ascii: string;
  fg: string;
  bg: string;
  width: number;
  protocol: "auto" | "kitty";
}

function pngSize(png: Uint8Array): { width: number; height: number } {
  if (
    png.length < 24 ||
    png[0] !== 0x89 ||
    png[1] !== 0x50 ||
    png[2] !== 0x4e ||
    png[3] !== 0x47
  ) {
    return { width: 1, height: 1 };
  }
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  return {
    width: Math.max(1, view.getUint32(16)),
    height: Math.max(1, view.getUint32(20)),
  };
}

/**
 * Shows the ASCII rendering immediately, then swaps it for the rasterized SVG
 * when terminal graphics are available. If rasterization fails, the ASCII
 * version remains visible.
 */
class MermaidSvgBlockRenderable extends BoxRenderable {
  constructor(context: Context, options: MermaidSvgBlockOptions) {
    super(context.renderer, {
      flexDirection: "column",
      width: "100%",
    });

    const fallback = new TextRenderable(context.renderer, {
      content: options.ascii,
      fg: options.fg,
      wrapMode: "none",
      selectable: true,
    });
    this.add(fallback);

    void renderMermaidPng(options.code, {
      bg: options.bg,
      fg: options.fg,
      width: options.width,
    })
      .then(async (png) => {
        if (this.isDestroyed) return;

        const { width, height } = pngSize(png);
        const columns =
          typeof this.width === "number" && this.width > 0 ? this.width : 80;
        const rows = Math.max(1, Math.ceil((columns * height) / width / 2));
        const image = new ImageRenderable(context.renderer, {
          source: png,
          fit: "fit",
          protocol: options.protocol,
          width: "100%",
          height: rows,
        });

        if (
          options.protocol === "auto" &&
          image.effectiveProtocol === "blocks"
        ) {
          image.destroy();
          return;
        }

        this.add(image);
        await image.loadPromise;

        if (this.isDestroyed) return;

        this.height = rows;
        this.remove(fallback);
        fallback.destroy();
        image.visible = true;
        this.invalidateIntrinsicSize();
        this.requestRender();
      })
      .catch(() => {
        // Keep the ASCII fallback when rasterization is unavailable.
      });
  }
}

export default Plugin.define({
  id: "io.github.goupdate.opencode-mermaid.tui",
  setup(context) {
    const configured = configuredMode(context.options.renderMode);
    const [settings, updateSettings] = context.storage.store<Settings>(
      "settings",
      {
        initial: { renderMode: null },
      },
    );
    const effectiveMode = (): RenderMode =>
      savedMode(settings.renderMode) ?? configured;

    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "io.github.goupdate.opencode-mermaid.render-mode",
          title: "Set Mermaid render mode",
          description:
            "Choose SVG terminal graphics or ASCII for Mermaid diagrams",
          group: "Mermaid",
          palette: true,
          slash: { name: "mermaid-render-mode" },
          run: async () => {
            const selected = await context.ui.dialog.select<RenderModeChoice>({
              title: "Mermaid render mode",
              current: savedMode(settings.renderMode) ?? "configured",
              options: RENDER_MODE_OPTIONS,
            });
            if (selected === undefined) return;

            const preference = selected === "configured" ? null : selected;
            await updateSettings((draft) => {
              draft.renderMode = preference;
            });

            context.ui.toast.show({
              message: `Mermaid render mode: ${modeTitle(preference ?? configured)}`,
              variant: "success",
            });
          },
        },
      ],
    }));

    const foreground = () =>
      colorString(
        context.options.color,
        context.themeMode === "light" ? "#24292f" : "#d4d4d4",
      );
    const background = () =>
      colorString(
        context.theme.background.base,
        context.themeMode === "light" ? "#ffffff" : "#1e1e1e",
      );

    return context.markdown.registerCodeBlockRenderer(
      LANGUAGE,
      (block, render) => {
        const ascii = () =>
          renderMermaidAsciiBlock(block.text, {
            useAscii: context.options.useAscii === true,
            paddingX: positiveInteger(context.options.paddingX, 5),
            paddingY: positiveInteger(context.options.paddingY, 5),
            boxBorderPadding: positiveInteger(
              context.options.boxBorderPadding,
              1,
            ),
          });

        if (
          effectiveMode() === "ascii" ||
          (effectiveMode() === "auto" && !supportsGraphics(context))
        ) {
          try {
            return new TextRenderable(context.renderer, {
              content: ascii(),
              fg: foreground(),
              wrapMode: "none",
              selectable: true,
            });
          } catch {
            return render.defaultRender();
          }
        }

        try {
          return new MermaidSvgBlockRenderable(context, {
            code: block.text,
            ascii: ascii(),
            fg: foreground(),
            bg: background(),
            width: positiveInteger(context.options.svgWidth, 1600),
            protocol: hasKittyGraphics(context) ? "kitty" : "auto",
          });
        } catch {
          return render.defaultRender();
        }
      },
    );
  },
});
