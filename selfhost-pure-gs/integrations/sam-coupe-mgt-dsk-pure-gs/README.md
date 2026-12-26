# sam-coupe-mgt-dsk-pure-gs

Standalone pure-GS zero-libc ELF64 validator for SAM Coupé MGT/SAMDOS `.mgt` 256-byte directory entries and 80×10×2 disk geometry.

## Scope
- Validates `status` byte: `0` (erased) or masked file type `1..20` (`status & 0x3F`, preserving hidden/protected flags `0x40`/`0x80`).
- Validates 10-byte printable ASCII/space filename (`0x01..0x0A`), rejecting non-printable/high bytes and all-space names.
- Validates BE16 `sector_count` (`1..1560`), `first_track` (`4..79` or `128..207`), `first_sector` (`1..10`), and scans the 195-byte sector address map (`0x0F..0xD1`).

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`env -i PATH=""`, 2x SHA-256 build parity).
- Zero-libc static ELF64: `` bytes, SHA-256 ``, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- Self-tests: `44/44 PASS` (Group 1: 16 status/truncation/flags, Group 2: 14 filename/sector_count, Group 3: 14 track/sector geometry).
- 2-run deterministic runtime parity (`env -i PATH=""`): ``.
