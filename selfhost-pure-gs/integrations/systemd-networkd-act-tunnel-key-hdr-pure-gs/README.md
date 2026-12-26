# systemd-networkd-act-tunnel-key-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc-tunnel_key(8)` / `act_tunnel_key` `[TunnelKey]` traffic control tunnel metadata action INI sections.

- **Section:** `[TunnelKey]`
- **Allowlisted keys:** `Kind`, `Mode`, `KeyID`, `SrcIP`, `DstIP`, `DstPort`, `TOS`, `TTL`, `NoChecksum`, `Index`, `Control`, `SkipHW`
- **Rules:** `#`/`;` comments, `LF`/`CRLF` line endings, duplicate section/key rejection via staged pending key slot, control-byte and bare-CR rejection.
- **Magic:** `0x544B4559` (`"TKEY"`)
- **Build:** `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- **Properties:** `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`, `zero_libc=1`
- **Self-tests:** `52/52 PASS`
