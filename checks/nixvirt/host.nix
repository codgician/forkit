# A NixOS host that uses the module of the flake in `src` as the owner's hosts do.
{ src, system }:
let
  flake = builtins.getFlake "path:${src}";
in
flake.inputs.nixpkgs.lib.nixosSystem {
  modules = [
    flake.nixosModules.default
    (
      { pkgs, ... }:
      {
        nixpkgs.hostPlatform = system;
        system.stateVersion = "24.11";
        boot.isContainer = true;
        documentation.enable = false;

        virtualisation.libvirtd = {
          enable = true;
          package = pkgs.libvirt;
          qemu.swtpm.enable = true;
        };
        virtualisation.libvirt = {
          enable = true;
          swtpm.enable = true;
          # libvirt's mock hypervisor, behind the daemon that `check` starts
          connections."test+unix:///default".domains = [
            {
              definition = builtins.toFile "forkit.xml" ''
                <domain type="test">
                  <name>forkit</name>
                  <uuid>0b6ab6fc-3c0f-4a0e-9f0c-6b1f6c1c7a52</uuid>
                  <memory unit="MiB">64</memory>
                  <os><type>hvm</type></os>
                </domain>
              '';
              active = true;
              restart = false;
            }
          ];
        };
      }
    )
  ];
}
