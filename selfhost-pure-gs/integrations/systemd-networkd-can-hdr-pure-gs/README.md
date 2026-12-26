# systemd-networkd-can-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.netdev(5)` `[NetDev]` + `[CAN]`/`[VXCAN]` virtual CAN bus device configuration files.

- **Sections**: `[NetDev]` (required), `[CAN]` (optional), `[VXCAN]` (optional, mutually exclusive with `[CAN]`)
- **Keys (`[NetDev]`)**: `Name` (1..15 chars, required), `Kind` (`vcan|vxcan|can`, required), `MTUBytes` (16..65535), `Description` (1..64 bytes)
- **Keys (`[VXCAN]`)**: `Peer` (1..15 chars)
- **Syntax & Hardening**: `#`/`;` comments, `LF`/`CRLF`, duplicate/conflicting section & duplicate key rejection, control-byte rejection
- **ABI**: Magic `1313030478` (`0x4E43414E` `"NCAN"`), `HDR=(1313030478, 46, 0, 46, 1)`
- **Build**: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- **ELF**: `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `47802` bytes, SHA-256 `25b157d4f64b1761ab3b377fef42c0eb000e4ae37e46db92a67540efcbe40f93`
- **Verification**: `46/46 PASS`, 2-run `env -i PATH=""` parity verified, `SHA256SUMS 3/3 OK`
