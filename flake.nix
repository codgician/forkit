{
  description = "Tools that forkit runs with, here and in CI";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs =
    { nixpkgs, ... }:
    {
      devShells = nixpkgs.lib.genAttrs [ "x86_64-linux" "aarch64-linux" ] (
        system: with nixpkgs.legacyPackages.${system}; {
          default = mkShellNoCC {
            packages = [
              bun
              docker-client
              git
              p7zip
            ];
          };
        }
      );
    };
}
