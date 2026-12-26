# systemd-networkd-act-tos-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc-tos` / `[TosAct]` traffic control ToS marking action INI sections.

- **Allowlisted keys**: `Parent`, `Index`, `Action`, `Bind`, `Flags`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `Value`, `HwStats`, `Order`
- **Rules**: `#`/`;` comments, `LF`/`CRLF`, duplicate section and duplicate key rejection via staged pending slot (`2072` -> `2053`), control-byte and bare-CR rejection, strict ToS `Value` validation (decimal `0..255`, hex `0x00..0xFF`, or named ToS words).
- **Magic**: `0x544F5341` (`1414484801`, `"TOSA"`)
- **Build**: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile systemd_networkd_act_tos_hdr_pure_gs_gate.gs systemd_networkd_act_tos_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- **Binary**: `78218` bytes, SHA-256 `b6d13f74836e15cadc87eff7563d084eb022337fdc17ca9e393a6cc3a90e5008`, `zero_libc=1` (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true`
- **Source**: `33820` bytes, SHA-256 `f6d48ece033db626ad3c306360011b70d8a8ce23068078d3ec0bed6a092b8b3a`
- **Self-test**: `56/56 PASS` under `env -i PATH=""`
