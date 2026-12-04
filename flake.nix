{
  description = "opencode-mermaid — OpenCode V2 plugin for inline Mermaid diagrams";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
    treefmt-nix = {
      url = "github:numtide/treefmt-nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs =
    {
      self,
      nixpkgs,
      flake-utils,
      treefmt-nix,
      ...
    }:
    flake-utils.lib.eachDefaultSystem (
      system:
      let
        pkgs = import nixpkgs { inherit system; };
        nodejs = pkgs.nodejs_24;

        package = pkgs.callPackage ./nix/package.nix {
          inherit nodejs;
        };

        treefmtconfig = treefmt-nix.lib.evalModule pkgs {
          projectRootFile = "flake.nix";
          programs = {
            nixfmt.enable = true;
            prettier.enable = true;
            shellcheck.enable = true;
            shfmt.enable = true;
          };
          settings = {
            formatter.shellcheck.excludes = [ ".envrc" ];
            global.excludes = [
              ".direnv/**"
              ".git/**"
              "dist/**"
              "flake.lock"
              "node_modules/**"
              "package-lock.json"
              "result/**"
            ];
          };
        };
      in
      {
        packages = {
          inherit package;
          default = package;
        };

        devShells.default = pkgs.mkShell {
          packages = with pkgs; [
            nodejs
            typescript-language-server
            nil
            nixd
            treefmtconfig.config.build.wrapper
          ];

          shellHook = ''
            echo "opencode-mermaid dev shell"
            echo "  npm ci / npm test / npm run typecheck / npm run build"
            echo "  nix build / nix flake check"
          '';
        };

        checks = {
          inherit package;
          formatting = treefmtconfig.config.build.check self;
        };

        formatter = treefmtconfig.config.build.wrapper;
      }
    );
}
