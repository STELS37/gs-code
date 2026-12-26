# systemd-networkd-macsec-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.netdev(5)` `[NetDev]` + `[MACsec]` `Kind=macsec` INI configuration (pivoted from existing `systemd-networkd-vxlan-hdr-pure-gs/`).

- **Required section**: `[NetDev]` (`Name` `1..15`, `Kind=macsec`, `MTUBytes` `68..65535`, `Description`)
- **Optional section**: `[MACsec]` (`Port` `1..65534`, `Encrypt`, `ReplayProtect`, `ReplayWindow`, `Validation` (`disabled|check|strict`), `SendSCI`, `IncludeSCI`, `Cipher`)
- **Rules**: `#`/`;` comments, `LF`/`CRLF`, duplicate section/key rejection, control-byte rejection
- **Magic**: `0x4D534543`
- **Tests**: `46/46 PASS` (22 valid, 24 invalid)
- **ABI**: `INTERP=0 DYNAMIC=0 NEEDED=0`, `det=1`, `zero_libc=1`
- **Binary size**: `112170` B
- **Binary SHA-256**: `55ebb43eb058cee39fe9ef3320937cb63fd9ddf020f360e28c9ce47a8e0b3df2`
- **Runtime 2-run SHA-256 parity**: `968264f9c88b94d320aa279361ede2a558cf5ec889d404e572a3f67ce4492cb6`
