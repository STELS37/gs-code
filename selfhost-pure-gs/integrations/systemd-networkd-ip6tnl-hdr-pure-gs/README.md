# systemd-networkd-ip6tnl-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.netdev(5)` `[NetDev]` + `[Tunnel]` `Kind=ip6tnl` IPv6-in-IPv6/IPv4-in-IPv6 tunnel device configuration files.

- **Sections**: `[NetDev]` (required), `[Tunnel]` (optional)
- **Keys (`[NetDev]`)**: `Name` (1..15 chars, required), `Kind=ip6tnl` (required), `MTUBytes` (68..65535), `Description` (1..64 bytes)
- **Keys (`[Tunnel]`)**: `Local`, `Remote`, `TTL` (0..255), `TOS` (0..255|`inherit`), `EncapsulationLimit` (0..255|`none`), `IPv6FlowLabel` (`inherit` or 1..5 hex digits), `CopyDSCP`, `Independent`, `Mode` (`ip6ip6|ipip6|any`)
- **Syntax & Hardening**: `#`/`;` comments, `LF`/`CRLF`, duplicate section/key rejection, control-byte rejection
- **ABI**: Magic `1229993556` (`0x49503654` `"IP6T"`), `HDR=(1229993556, 46, 0, 46, 1)`
- **Build**: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- **ELF**: `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `81114` bytes, SHA-256 `ffe8addeda157e7f7390de313aceba9a43ee674c4e8a19c0685ad04abcc8d1d7`
- **Verification**: `46/46 PASS`, 2-run `env -i PATH=""` parity verified, `SHA256SUMS 3/3 OK`
