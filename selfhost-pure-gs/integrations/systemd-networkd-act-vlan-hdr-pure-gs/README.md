# systemd-networkd-act-vlan-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc-vlan(8)` / `act_vlan` `[VLAN]` traffic control VLAN manipulation action INI sections.

- **Section:** `[VLAN]`
- **Allowlisted keys:** `Kind`, `Mode`, `ID`, `Protocol`, `Priority`, `Action`, `Index`, `Control`, `SkipHW`, `SkipSW`, `Cookie`, `Mangle`
- **Rules:** `#`/`;` comments, `LF`/`CRLF` line endings, duplicate section/key rejection via staged pending key slot, control-byte and bare-CR rejection.
- **Magic:** `0x564C414E` (`"VLAN"`)
- **Build:** `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- **Properties:** `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`, `zero_libc=1`
- **Self-tests:** `52/52 PASS`
