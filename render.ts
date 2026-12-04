import { createRequire } from "node:module";
import { Resvg } from "@resvg/resvg-js";
import {
  renderMermaid,
  renderMermaidAscii,
  type AsciiRenderOptions,
  type RenderOptions,
} from "beautiful-mermaid";

const require = createRequire(import.meta.url);
let interFontPath: string | undefined;

function interFontFile(): string {
  interFontPath ??=
    require.resolve("@fontsource-variable/inter/files/inter-latin-wght-normal.woff2");
  return interFontPath;
}

export interface MermaidPngOptions extends RenderOptions {
  /** Raster width in pixels before the terminal scales the image down. */
  width?: number;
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
  const svg = await renderMermaid(code, svgOptions);
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    background: svgOptions.bg ?? "#ffffff",
    font: {
      loadSystemFonts: false,
      fontFiles: [interFontFile()],
      defaultFontFamily: "Inter",
    },
  });

  return resvg.render().asPng();
}
