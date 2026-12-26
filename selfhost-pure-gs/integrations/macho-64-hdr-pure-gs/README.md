# Mach-O 64-bit Header & Load Command Pure-GS Zero-Libc Guard

Standalone deterministic zero-libc Pure-GS subsystem verifying macOS Mach-O 64-bit (`0xFEEDFACF` LE) headers, load commands (`LC_SEGMENT_64`, `LC_LOAD_DYLIB`, `LC_CODE_SIGNATURE`), W^X policy, and bounds.

Does not modify `std/`. Zero recursion, zero nested `iterate(...)`.

## Checks (42/42)

- **Group 1 (1..14):** LE magic `0xFEEDFACF`, `cputype` allowlist (`x86_64`/`arm64`), `filetype` (`1,2,6,8`), `ncmds <= 32`, `32 + sizeofcmds <= buf_len`.
- **Group 2 (15..28):** `reserved == 0`, `cmdsize >= 8` & 8-byte alignment, exact sum of `cmdsize == sizeofcmds`, `LC_SEGMENT_64` `fileoff+filesize <= buf_len`, W^X `initprot` guard, `nsects <= 16` & section table sizing.
- **Group 3 (29..42):** `LC_LOAD_DYLIB` `name_offset` bounds, `LC_CODE_SIGNATURE` `dataoff+datasize <= buf_len`, multi-command walk, 32-command cap / 33-command rejection.

## Latest Verification

- `DET=true` (` B`, `sha256: `)
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- `env -i PATH=""` 2-run SHA-256 parity: ``
- `42/42 PASS` (`overall=1`, `first_fail=0`, `g1=1 g2=1 g3=1`)
