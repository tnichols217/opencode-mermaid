import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["index.ts", "tui.ts"],
  format: ["esm"],
  outDir: "dist",
  clean: true,
  noExternal: [/^beautiful-mermaid$/, /^@dagrejs\//],
  external: [
    /^@opencode\/plugin(\/.*)?$/,
    /^@opentui\//,
    /^@resvg\//,
    /^@fontsource/,
    /^solid-js(\/.*)?$/,
  ],
  dts: false,
  splitting: false,
  sourcemap: false,
  minify: false,
  target: "esnext",
});
