# systemd-networkd-act-continue-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc` `continue` action `[ContinueAct]` INI sections.

- **Allowlisted keys**: `Parent`, `Index`, `Action`, `Bind`, `Flags`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `NextChain`, `HwStats`, `Order`
- **Rules**: `#`/`;` comments, `LF`/`CRLF`, duplicate section and duplicate key rejection via staged pending slot (`2072` -> `2053`), control-byte and bare-CR rejection.
- **Magic**: `0x434F4E54` (`1129270868`, `"CONT"`)
- **Build**: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile systemd_networkd_act_continue_hdr_pure_gs_gate.gs systemd_networkd_act_continue_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- **Binary**: `88282` bytes, SHA-256 `7f76579975a0100f40f2d5d422a90cf89a0525d2c252aa89317fc43a466669b2`, `zero_libc=1` (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true`
- **Source**: `38352` bytes, SHA-256 `ca873286a95b0ba87b1608acd4ff829d37516af7b230d2411ffe06bee6ef9a21`
- **Self-test**: `56/56 PASS` under `env -i PATH=""`
