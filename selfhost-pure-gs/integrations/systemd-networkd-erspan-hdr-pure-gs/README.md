# systemd-networkd-erspan-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.netdev(5)` `[NetDev]` + `[Tunnel]` `Kind=erspan` Encapsulated Remote SPAN configuration files.

- **Sections**: `[NetDev]` (required), `[Tunnel]` (required)
- **Keys (`[NetDev]`)**: `Name` (1..15 chars, required), `Kind=erspan` (required), `MTUBytes` (68..65535), `Description` (1..64 bytes)
- **Keys (`[Tunnel]`)**: `Local` (IPv4 or `any`), `Remote` (IPv4, required), `Key` (0..1048575), `ERSPANIndex` (0..1048575), `TTL` (0..255), `TOS` (0..255 or `inherit`)
- **Syntax & Hardening**: `#`/`;` comments, `LF`/`CRLF`, duplicate section/key rejection, control-byte rejection
- **ABI**: Magic `1314276690` (`0x4E564552` `"NVER"`), `HDR=(1314276690, 46, 0, 46, 1)`
- **Build**: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- **ELF**: `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `60074` bytes, SHA-256 `9100309601f307bfdb2ac19ba2bbf689b40de07a7cfc8d6dfe2edf55abfe4f00`
- **Verification**: `46/46 PASS`, 2-run `env -i PATH=""` parity verified, `SHA256SUMS 3/3 OK`
