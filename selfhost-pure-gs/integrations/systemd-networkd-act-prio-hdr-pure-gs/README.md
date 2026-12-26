# systemd-networkd-act-prio-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc` `prio` action `[PrioAct]` INI sections.

- **Allowlisted keys**: `Parent`, `Index`, `Action`, `Bind`, `Flags`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `Priority`, `HwStats`, `Order`
- **Rules**: `#`/`;` comments, `LF`/`CRLF`, duplicate section and duplicate key rejection via staged pending slot (`2072` -> `2053`), control-byte and bare-CR rejection.
- **Magic**: `0x5052494F` (`1347569999`, `"PRIO"`)
- **Build**: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile systemd_networkd_act_prio_hdr_pure_gs_gate.gs systemd_networkd_act_prio_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- **Binary**: `79722` bytes, SHA-256 `ca6a8743410f36a7759983c1b235494e1a37d27006d90b0e76665b66aa4abae9`, `zero_libc=1` (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true`
- **Source**: `34683` bytes, SHA-256 `f99327047e56800eed8ed387ab25d45bd189fd1d95697fee93c452be29f09efc`
- **Self-test**: `56/56 PASS` under `env -i PATH=""`
