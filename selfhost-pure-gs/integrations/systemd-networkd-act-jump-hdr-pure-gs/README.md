# systemd-networkd-act-jump-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc` `jump` action `[JumpAct]` INI sections.

- **Allowlisted keys**: `Parent`, `Index`, `Action`, `Bind`, `Flags`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `NextChain`, `HwStats`, `Order`
- **Rules**: `#`/`;` comments, `LF`/`CRLF`, duplicate section and duplicate key rejection via staged pending slot (`2072` -> `2053`), control-byte and bare-CR rejection.
- **Magic**: `0x4A554D50` (`1247104336`, `"JUMP"`)
- **Build**: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile systemd_networkd_act_jump_hdr_pure_gs_gate.gs systemd_networkd_act_jump_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- **Binary**: `80250` bytes, SHA-256 `eada400262c346bbe363642ef20ac705060e7432740892cc3524e2ca732be44d`, `zero_libc=1` (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true`
- **Source**: `34861` bytes, SHA-256 `e021cdc4435616d3026ad25a037ce3d7c2e343faa8cc29afd8d843c051159b25`
- **Self-test**: `56/56 PASS` under `env -i PATH=""`
