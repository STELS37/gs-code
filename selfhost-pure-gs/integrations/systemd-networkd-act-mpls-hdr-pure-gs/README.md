# systemd-networkd-act-mpls-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc-mpls(8)` / `act_mpls` `[MPLS]` traffic control MPLS manipulation action INI sections.

- **Section:** `[MPLS]`
- **Allowlisted keys:** `Kind`, `Action`, `Label`, `TC`, `BOS`, `TTL`, `Proto`, `MacPush`, `Index`, `Control`, `SkipHW`, `SkipSW`
- **Rules:** `#`/`;` comments, `LF`/`CRLF` line endings, duplicate section/key rejection via staged pending key slot, control-byte and bare-CR rejection.
- **Magic:** `0x4D504C53` (`"MPLS"`)
- **Build:** `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- **Properties:** `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`, `zero_libc=1`
- **Self-tests:** `52/52 PASS`
