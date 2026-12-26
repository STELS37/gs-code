# systemd-networkd-gre-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.netdev(5)` `[NetDev]` + `[Tunnel]` `Kind=gre` INI configuration.

- **Required section**: `[NetDev]` (`Name` `1..15`, `Kind=gre`, `MTUBytes` `68..65535`, `Description`)
- **Optional section**: `[Tunnel]` (`Local`, `Remote`, `TOS` `0..255`, `TTL` `0..255`, `DiscoverPathMTU`, `Key`, `InputKey`, `OutputKey`, `Independent`)
- **Rules**: `#`/`;` comments, `LF`/`CRLF`, duplicate section/key rejection, control-byte rejection
- **Magic**: `0x47524554`
- **Tests**: `46/46 PASS` (22 valid, 24 invalid)
- **ABI**: `INTERP=0 DYNAMIC=0 NEEDED=0`, `det=1`, `zero_libc=1`
- **Binary size**: `99930` B
- **Binary SHA-256**: `41595a817e33add8763059a5b50de9b8bb39bff2f54a81922710f3a11b1f27d1`
- **Runtime 2-run SHA-256 parity**: `588b4a9ca369b0c58b05e0d1e234f3ae097e60d26bb93dc0a9dc75eee748ab9f`
