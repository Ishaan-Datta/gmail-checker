{
  description = "Gmail Checker extension development shell";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };

  outputs =
    { nixpkgs, flake-utils, ... }:
    flake-utils.lib.eachDefaultSystem (
      system:
      let
        pkgs = import nixpkgs { inherit system; };
      in
      {
        devShells.default = pkgs.mkShell {
          packages = [
            pkgs.bun
            pkgs.firefox
            pkgs.git
            pkgs.nodejs_22
            pkgs.unzip
            pkgs.just
          ];

          FIREFOX_BINARY = "${pkgs.firefox}/bin/firefox";

          shellHook = ''
            bun install --frozen-lockfile
          '';
        };
      }
    );
}
