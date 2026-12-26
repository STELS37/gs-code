# vCard 4.0 (RFC 6350) Parser & Security Guard (Pure-GS, Zero-Libc)

Standalone deterministic pure-GS zero-libc RFC 6350 vCard 4.0 gate under `selfhost-pure-gs/integrations/vcard4-pure-gs/` (strict linear `s:ints`, pure `iterate(...)`, zero edits to `std/`).

- ELF64 size: `17658 B`
- ELF64 SHA-256: `af87ea1a6c9ca55a6cb6cad623eb62e6dcf6124150e8108908991a4ebd23cda4`
- `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run SHA-256 parity (`env -i PATH=""`): `fafbf9bdced9ac20f9f0a79a62814a7e2fedf96c19bfae66ca7d2e4837c064fb`
- Summary `s[7936..7943]`: `(1, 40, 40, 0, 1, 1, 1, 1447244848)` (`abi_ver=1`, magic `0x56433430` `"VC40"`)
- Checks: `40/40 PASS` (8 unfolding/CR-LF, 8 escape/unescape, 8 envelope SM, 6 param/anti-DoS, 10 formula/EMAIL/TEL guards)
