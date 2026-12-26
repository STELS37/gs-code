# systemd-networkd-act-pass-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc` `pass` action `[PassAct]` INI sections.

- **Allowlisted keys**: `Parent`, `Index`, `Action`, `Bind`, `Flags`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `Priority`, `HwStats`, `Order`
- **Rules**: `#`/`;` comments, `LF`/`CRLF`, duplicate section and duplicate key rejection via staged pending slot (`2072` -> `2053`), control-byte and bare-CR rejection.
- **Magic**: `0x50415353` (`1346458451`, `"PASS"`)
- **Build**: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile systemd_networkd_act_pass_hdr_pure_gs_gate.gs systemd_networkd_act_pass_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- **Binary**: `79498` bytes, SHA-256 `7400610369c036cd7ba84aded763d25b9f2298bb723fe60f6663a948cc638386`, `zero_libc=1` (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true`
- **Source**: `34597` bytes, SHA-256 `2ddf7562e355c6a2f6bcd38645625c8db7eb1d847d5c9532ab36e2af27586f67`
- **Self-test**: `56/56 PASS` under `env -i PATH=""`
