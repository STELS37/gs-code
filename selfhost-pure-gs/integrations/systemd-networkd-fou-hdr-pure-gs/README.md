# systemd-networkd-fou-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.netdev(5)` `[NetDev]` + `[FooOverUDP]` `Kind=fou` Foo-over-UDP encapsulation device configuration files.

- **Sections**: `[NetDev]` (required), `[FooOverUDP]` (optional)
- **Keys (`[NetDev]`)**: `Name` (1..15 chars, required), `Kind=fou` (required), `MTUBytes` (68..65535), `Description` (1..64 bytes)
- **Keys (`[FooOverUDP]`)**: `Encapsulation` (`FooOverUDP|GenericUDPEncapsulation`), `Port` (1..65535), `PeerPort` (1..65535), `Protocol` (0..255), `Local`, `Peer`
- **Syntax & Hardening**: `#`/`;` comments, `LF`/`CRLF`, duplicate section/key rejection, control-byte rejection
- **ABI**: Magic `1313230677` (`0x4E464F55` `"NFOU"`), `HDR=(1313230677, 46, 0, 46, 1)`
- **Build**: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- **ELF**: `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `64714` bytes, SHA-256 `6dab5739f00ef8725623c036622ab7d9e109b39cb751ae34d3d3c25de46adc12`
- **Verification**: `46/46 PASS`, 2-run `env -i PATH=""` parity verified, `SHA256SUMS 3/3 OK`
