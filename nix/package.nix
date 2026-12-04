{
  lib,
  buildNpmPackage,
  nodejs,
}:
buildNpmPackage {
  pname = "opencode-mermaid";
  version = "0.2.0";

  src = lib.fileset.toSource {
    root = ../.;
    fileset = lib.fileset.unions [
      ../LICENSE
      ../README.md
      ../index.test.ts
      ../index.ts
      ../package-lock.json
      ../package.json
      ../tsconfig.json
      ../tsup.config.ts
    ];
  };

  inherit nodejs;

  npmDepsHash = "sha256-FLPsx+ezhPKkyBU5aUa+nDGkbQNWeA45wYUDYVRIf+g=";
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
