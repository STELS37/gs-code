# systemd-networkd-act-connmark-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc-connmark(8)` / `act_connmark` `[Connmark]` traffic control connection-mark action INI sections.

- **Section:** `[Connmark]`
- **Allowlisted keys:** `Kind`, `Zone`, `Mark`, `Mask`, `Save`, `Restore`, `Index`, `Control`, `Bind`, `RefCount`, `SkipHW`, `SkipSW`
- **Rules:** `#`/`;` comments, `LF`/`CRLF` line endings, duplicate section/key rejection via staged pending key slot, control-byte and bare-CR rejection.
- **Magic:** `0x434E4D4B` (`"CNMK"`)
- **Build:** `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- **Properties:** `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`, `zero_libc=1`
- **Self-tests:** `52/52 PASS`
