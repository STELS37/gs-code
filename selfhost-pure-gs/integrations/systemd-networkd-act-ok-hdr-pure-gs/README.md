# systemd-networkd-act-ok-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc` `ok` action `[OkAct]` INI sections.

- **Allowlisted keys**: `Parent`, `Index`, `Action`, `Bind`, `Flags`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `Priority`, `HwStats`, `Order`
- **Rules**: `#`/`;` comments, `LF`/`CRLF`, duplicate section and duplicate key rejection via staged pending slot (`2072` -> `2053`), control-byte and bare-CR rejection.
- **Magic**: `0x4F4B4143` (`1330331971`, `"OKAC"`)
- **Build**: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile systemd_networkd_act_ok_hdr_pure_gs_gate.gs systemd_networkd_act_ok_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- **Binary**: `75402` bytes, SHA-256 `31e2d967fffe394e25456789f2c5a212b0612297926dca25db88c737524bdec5`, `zero_libc=1` (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true`
- **Source**: `32905` bytes, SHA-256 `5b87937a1c0ff7e077b9ca0214a5b2a73057e9fc2cd3e4a7e019ded792063082`
- **Self-test**: `56/56 PASS` under `env -i PATH=""`
