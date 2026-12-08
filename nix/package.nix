{
  lib,
  buildNpmPackage,
  nodejs,
}:
buildNpmPackage {
  pname = "opencode-mermaid";
  version = "0.3.0";

  src = lib.fileset.toSource {
    root = ../.;
    fileset = lib.fileset.unions [
      ../LICENSE
      ../README.md
      ../fonts
      ../index.test.ts
      ../index.ts
      ../package-lock.json
      ../package.json
      ../render.ts
      ../tsconfig.json
      ../tsup.config.ts
      ../tui.ts
    ];
  };

  inherit nodejs;

  npmDepsHash = "sha256-l9PfblFNh53a8LqAtsUAxl6JUpX2rHW+CRvh7C5BRx0=";
  npmBuildScript = "build";

  doCheck = true;
  checkPhase = ''
    runHook preCheck
    npm run typecheck
    npm test
    runHook postCheck
  '';

  meta = {
    description = "OpenCode V2 plugin for rendering Mermaid diagrams inline";
    homepage = "https://github.com/tnichols217/opencode-mermaid";
    license = lib.licenses.mit;
    platforms = lib.platforms.linux;
  };
}
