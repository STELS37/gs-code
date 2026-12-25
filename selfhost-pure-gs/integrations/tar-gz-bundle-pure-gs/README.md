# Unified Pure-GS Zero-Libc TAR.GZ Bundle Verifier Gate

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/tar-gz-bundle-pure-gs/`.
Composes:
- `tar-bundle-pure-gs` (`5876ac1a`): POSIX USTAR/PAX codec, path/symlink/device security guards, 2×512 zero EOA check, and SHA-256 manifest verifier
- `archive-codec-pure-gs` (`5c05bdfa`): IEEE 802.3 CRC-32 (`0xEDB88320`), RFC 1951 DEFLATE (stored + fixed Huffman + LZ77), RFC 1952 GZIP wrap/unwrap, and decompression bomb guards
- `std/sha256.gs` (read-only; `std/`, `tar-bundle-pure-gs/`, and `archive-codec-pure-gs/` untouched)

Pure `iterate(...)` loops (zero recursion), strict single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `tar_gz_bundle_pure_gs_gate.gs` — unified Pure-GS E2E `tar.gz` codec, guards, SHA-256 verifier, and 36-check fail-closed self-gate
- `tar_gz_bundle_pure_gs_gate.elf` — static zero-libc ELF64 (`111,786 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/tar-gz-bundle-pure-gs/tar_gz_bundle_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/tar-gz-bundle-pure-gs/tar_gz_bundle_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0,0,0,0,0,0 --region-result
```

## Coverage (36/36 PASS under `env -i PATH=""`)

- **Group A (Checks 1–8 — E2E Reproducible `tar.gz` Pipeline):** Normalization (`uid=gid=mtime=0` from dirty `1000/1000/1700000000`) -> USTAR archive -> RFC 1952 GZIP framing (`1F 8B 08 00`, `CRC-32`, `ISIZE=3072`, total `3095 B`) -> unwrap & CRC-32/ISIZE check -> 2×512 zero EOA -> path/symlink/device guard -> FIPS 180-4 SHA-256 verification of both `"abc"` and `"hello\n"`; deterministic double-wrap parity; Fixed Huffman GZIP roundtrip (`"hello world!"`); empty GZIP roundtrip; CRC-32 KAT (`"123456789" == 0xCBF43926`).
- **Group B (Checks 9–18 — GZIP / DEFLATE Negative & Bomb Security Tests):** Bad GZIP magic byte 0 (`0x1E`) and byte 1 (`0x8A`), bad method (`!= 8`), reserved flags (`0xE0`), 1-bit flip in GZIP payload (`err=6`), 1-bit flip in CRC-32 trailer (`err=6`), ISIZE mismatch (`err=7`), truncated GZIP stream, decompression bomb oversize guard (`512 < 3072`, `err=8`), and compression-ratio bomb guard (`100x > 10x`, `bomb_err=2`).
- **Group C (Checks 19–36 — USTAR / PAX / Security Guards & E2E Tamper Tests):** Path traversal (`../a`, `a/../b`, `a/..`, `/etc`, and `../a` inside valid GZIP), symlink escape (`'2'`, `../out` inside valid GZIP), hardlink escape (`'1'`, `/etc/passwd`), char device (`'3'`), block device (`'4'`), FIFO (`'6'`), tampered TAR payload byte inside valid GZIP (`err=11`), non-reproducible `mtime != 0` inside valid GZIP (`err=8`), non-reproducible `uid != 0` (`err=8`), corrupted 2×512 zero EOA inside valid GZIP (`err=10`), truncated TAR inside valid GZIP (`err=9`), bad USTAR checksum inside valid GZIP (`err=2`), bad USTAR magic `"ustar "` inside valid GZIP (`err=1`), and valid PAX extended header `size=` record.

## Region Summary ABI (`s[16128..16135]`)

- `s[16128]` = `overall_ok` (`1`)
- `s[16129]` = `passed` (`36`)
- `s[16130]` = `total` (`36`)
- `s[16131]` = `last_fail` (`0`)
- `s[16132]` = `e2e_ok` (`1`)
- `s[16133]` = `gz_neg_ok` (`1`)
- `s[16134]` = `tar_sec_ok` (`1`)
- `s[16135]` = `magic` (`1413962306` = `0x54475A42` = `"TGZB"`)
- `s[16136..16171]` = per-check `PASS(1)/FAIL(0)` flags (`1..36`)

2-run stdout SHA-256 parity (`env -i PATH=""`, 65,536 B payload): `f4b852158ff923e379816ac319a4510f82631a21aa09a49c0c8c58ad957cdddc`.
