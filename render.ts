import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import {
  renderMermaid,
  renderMermaidAscii,
  type AsciiRenderOptions,
  type RenderOptions,
} from "beautiful-mermaid";

let interFontPath: string | undefined;

function interFontFile(): string {
  if (interFontPath) return interFontPath;
  for (const url of [
    new URL("./fonts/Inter.ttf", import.meta.url),
    new URL("../fonts/Inter.ttf", import.meta.url),
  ]) {
    const file = fileURLToPath(url);
    if (existsSync(file)) {
      interFontPath = file;
      return file;
    }
  }
  throw new Error("Inter font file not found");
}

export interface MermaidPngOptions extends RenderOptions {
  /** Raster width in pixels before the terminal scales the image down. */
  width?: number;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function parseColor(value: string | undefined, fallback: Rgb): Rgb {
  if (!value) return fallback;

  const hex = value.trim().match(/^#([0-9a-f]{3,8})$/i)?.[1];
  if (hex) {
    const expand = (part: string) =>
      part.length === 1
        ? Number.parseInt(part + part, 16)
        : Number.parseInt(part, 16);
    if (hex.length === 3 || hex.length === 4) {
      return {
        r: expand(hex[0]),
        g: expand(hex[1]),
        b: expand(hex[2]),
      };
    }
    if (hex.length === 6 || hex.length === 8) {
      return {
        r: expand(hex.slice(0, 2)),
        g: expand(hex.slice(2, 4)),
        b: expand(hex.slice(4, 6)),
      };
    }
  }

  const rgb = value.trim().match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgb) {
    return {
      r: Math.min(255, Number(rgb[1])),
      g: Math.min(255, Number(rgb[2])),
      b: Math.min(255, Number(rgb[3])),
    };
  }

  return fallback;
}

function toHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b]
    .map((value) =>
      Math.max(0, Math.min(255, Math.round(value)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function mix(
  foreground: string | undefined,
  background: string | undefined,
  weight: number,
): string {
  const bg = parseColor(background, { r: 255, g: 255, b: 255 });
  const fg = parseColor(foreground, { r: 39, g: 39, b: 42 });
  return toHex({
    r: fg.r * weight + bg.r * (1 - weight),
    g: fg.g * weight + bg.g * (1 - weight),
    b: fg.b * weight + bg.b * (1 - weight),
  });
}

function replaceCssVars(
  input: string,
  variables: Readonly<Record<string, string>>,
): string {
  let output = "";
  let offset = 0;

  while (offset < input.length) {
    const start = input.indexOf("var(", offset);
    if (start === -1) {
      output += input.slice(offset);
      break;
    }
    output += input.slice(offset, start);

    let depth = 0;
    let end = start + 4;
    for (; end < input.length; end++) {
      const char = input[end];
      if (char === "(") depth++;
      else if (char === ")") {
        if (depth === 0) break;
        depth--;
      }
    }

    const inside = input.slice(start + 4, end);
    let comma = -1;
    depth = 0;
    for (let index = 0; index < inside.length; index++) {
      const char = inside[index];
      if (char === "(") depth++;
      else if (char === ")") depth--;
      else if (char === "," && depth === 0) {
        comma = index;
        break;
      }
    }

    const name = (comma === -1 ? inside : inside.slice(0, comma)).trim();
    const fallback = comma === -1 ? undefined : inside.slice(comma + 1).trim();
    output +=
      variables[name] ??
      (fallback ? replaceCssVars(fallback, variables) : undefined) ??
      "currentColor";
    offset = end + 1;
  }

  return output;
}

function inlineSvgColors(
  svg: string,
  colors: Readonly<Record<string, string>>,
): string {
  return replaceCssVars(svg, colors).replace(/@import[^;]+;/g, "");
}

function diagramColors(options: MermaidPngOptions) {
  const bg = options.bg ?? "#ffffff";
  const fg = options.fg ?? "#27272a";
  return {
    "--bg": bg,
    "--fg": fg,
    "--line": options.line ?? mix(fg, bg, 0.3),
    "--accent": options.accent ?? mix(fg, bg, 0.5),
    "--muted": options.muted ?? mix(fg, bg, 0.6),
    "--surface": options.surface ?? mix(fg, bg, 0.03),
    "--border": options.border ?? mix(fg, bg, 0.2),
    "--_text": fg,
    "--_text-sec": options.muted ?? mix(fg, bg, 0.6),
    "--_text-muted": options.muted ?? mix(fg, bg, 0.6),
    "--_text-faint": mix(fg, bg, 0.25),
    "--_line": options.line ?? mix(fg, bg, 0.3),
    "--_arrow": options.accent ?? mix(fg, bg, 0.5),
    "--_node-fill": options.surface ?? mix(fg, bg, 0.03),
    "--_node-stroke": options.border ?? mix(fg, bg, 0.2),
    "--_group-fill": bg,
    "--_group-hdr": mix(fg, bg, 0.05),
    "--_inner-stroke": mix(fg, bg, 0.12),
    "--_key-badge": mix(fg, bg, 0.1),
  };
}

/** Render Mermaid to the Unicode/ASCII text used by the terminal fallback. */
export function renderMermaidAsciiBlock(
  code: string,
  options: AsciiRenderOptions = {},
): string {
  return renderMermaidAscii(code, options).trimEnd();
}

/** Render Mermaid to PNG for terminals that support Kitty graphics or SIXEL. */
export async function renderMermaidPng(
  code: string,
  options: MermaidPngOptions = {},
): Promise<Uint8Array> {
  const { width = 1600, ...svgOptions } = options;
  const colors = diagramColors(options);
  const svg = await renderMermaid(code, {
    ...svgOptions,
    bg: colors["--bg"],
    fg: colors["--fg"],
    line: colors["--line"],
    accent: colors["--accent"],
    muted: colors["--muted"],
    surface: colors["--surface"],
    border: colors["--border"],
    transparent: false,
  });
  const resvg = new Resvg(inlineSvgColors(svg, colors), {
    fitTo: { mode: "width", value: width },
    // Transparent image pixels expose the terminal default in Kitty/SIXEL,
    // not the background OpenCode paints behind the message. Flatten onto the
    // active theme background so inline images blend into the TUI.
    background: colors["--bg"],
    font: {
      loadSystemFonts: false,
      fontFiles: [interFontFile()],
      defaultFontFamily: "Inter",
    },
  });

  return resvg.render().asPng();
}
