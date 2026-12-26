# systemd-networkd-act-mark-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc` `mark` action `[MarkAct]` INI sections.

- **Allowlisted keys**: `Parent`, `Index`, `Action`, `Bind`, `Flags`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `Mark`, `HwStats`, `Order`
- **Rules**: `#`/`;` comments, `LF`/`CRLF`, duplicate section and duplicate key rejection via staged pending slot (`2072` -> `2053`), control-byte and bare-CR rejection.
- **Magic**: `0x4D41524B` (`1296126539`, `"MARK"`)
- **Build**: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile systemd_networkd_act_mark_hdr_pure_gs_gate.gs systemd_networkd_act_mark_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- **Binary**: `77626` bytes, SHA-256 `14b34d51d970deb5598c64de186858814fcd55b622a29a92842256bc08d6316a`, `zero_libc=1` (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true`
- **Source**: `33715` bytes, SHA-256 `ccf5dc571d4b7f32fe9eca3a9aa62718e5719f03c524d2e37c4e1fc6e60a04ae`
- **Self-test**: `56/56 PASS` under `env -i PATH=""`
