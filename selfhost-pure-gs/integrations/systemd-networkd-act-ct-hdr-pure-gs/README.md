# systemd-networkd-act-ct-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc-ct(8)` / `act_ct` `[CT]` traffic control conntrack action INI sections.

- **Section:** `[CT]`
- **Allowlisted keys:** `Kind`, `Zone`, `Commit`, `Force`, `Clear`, `NAT`, `NATSrc`, `NATDst`, `Index`, `Control`, `SkipHW`, `SkipSW`
- **Rules:** `#`/`;` comments, `LF`/`CRLF` line endings, duplicate section/key rejection via staged pending key slot, control-byte and bare-CR rejection.
- **Magic:** `0x43544143` (`"CTAC"`)
- **Build:** `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- **Properties:** `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`, `zero_libc=1`
- **Self-tests:** `52/52 PASS`
