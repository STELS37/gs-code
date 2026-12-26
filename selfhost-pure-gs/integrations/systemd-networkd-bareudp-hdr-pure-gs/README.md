# systemd-networkd-bareudp-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.netdev(5)` `[NetDev]` + `[BareUDP]` `Kind=bareudp` INI configuration.

- **Required section**: `[NetDev]` (`Name` `1..15`, `Kind=bareudp`, `MTUBytes` `68..65535`, `Description`)
- **Optional section**: `[BareUDP]` (`DestinationPort` `1..65535`, `EtherType` (`ipv4|ipv6|mpls-uc|mpls-mc`))
- **Rules**: `#`/`;` comments, `LF`/`CRLF`, duplicate section/key rejection, control-byte rejection
- **Magic**: `0x42554450`
- **Tests**: `46/46 PASS` (22 valid, 24 invalid)
- **ABI**: `INTERP=0 DYNAMIC=0 NEEDED=0`, `det=1`, `zero_libc=1`
- **Binary size**: `111146` B
- **Binary SHA-256**: `b26f7859c44be402301928f813cfc06709a592c1905413c028de16dfb80cbfac`
- **Runtime 2-run SHA-256 parity**: `cb0cb74373676920c72a44d62139c98e2c1f4ae535820a0903065d44971fcd42`
