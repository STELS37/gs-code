# systemd-networkd-act-shot-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc` `shot` action `[ShotAct]` INI sections.

- **Allowlisted keys**: `Parent`, `Index`, `Action`, `Bind`, `Flags`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `Reason`, `HwStats`, `Order`
- **Rules**: `#`/`;` comments, `LF`/`CRLF`, duplicate section and duplicate key rejection via staged pending slot (`2072` -> `2053`), control-byte and bare-CR rejection.
- **Magic**: `0x53484F54` (`1397247828`, `"SHOT"`)
- **Build**: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile systemd_networkd_act_shot_hdr_pure_gs_gate.gs systemd_networkd_act_shot_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- **Binary**: `79290` bytes, SHA-256 `67ded1b948a11522b9a164d4c5a8a43fae413b79bb1986f58fd8b3c72022795f`, `zero_libc=1` (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true`
- **Source**: `34572` bytes, SHA-256 `e198365d8e7a1d99754bfb77b78dda5a3861105aa17f1eb9b681fe2cf290e1d9`
- **Self-test**: `56/56 PASS` under `env -i PATH=""`
