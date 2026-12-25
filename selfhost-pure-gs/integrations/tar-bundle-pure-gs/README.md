# Pure-GS Zero-Libc POSIX USTAR/PAX Tar & SHA-256 Reproducible Bundle Gate

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/tar-bundle-pure-gs/`.
Pure `iterate(...)` loops (zero recursion), strict single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`, and read-only reuse of `std/sha256.gs` (`std/` untouched).

## Artifacts

- `tar_bundle_pure_gs_gate.gs` — Pure-GS USTAR/PAX codec, security guards, SHA-256 bundle verifier, and 32-check fail-closed self-gate
- `tar_bundle_pure_gs_gate.elf` — static zero-libc ELF64 (`91,306 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/tar-bundle-pure-gs/tar_bundle_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/tar-bundle-pure-gs/tar_bundle_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (32/32 PASS under `env -i PATH=""`)

- **Group A (Checks 1–10 — USTAR 512 B Header Codec & Checksum):** Regular file (`'0'`), directory (`'5'`), `prefix` field, reproducible normalization (`uid=gid=mtime=0`), high-bit unsigned checksum, signed-char checksum compatibility, plus fail-closed rejection of bad checksum (`err=2`), bad magic `"ustar "` (`err=1`), bad version `"01"` (`err=1`), and invalid octal digit `'8'` (`err=3`).
- **Group B (Checks 11–22 — Security Guards):** Path traversal (`../a`, `a/../b`, `a/..`), leading slash (`/etc`), traversal in `prefix`, symlink/hardlink escape (`'2'`/`'1'`), char device (`'3'`), block device (`'4'`), FIFO (`'6'`), and size overflow (`err=4`).
- **Group C (Checks 23–32 — PAX, Reproducibility, EOA, Truncation & SHA-256 Bundle):** Zero-block detection, safe relative symlink, strict reproducible rejection of non-zero `mtime`/`uid` (`err=8`), valid/malformed PAX extended header `size=` records (`err=14`), full 2-file USTAR bundle verification against FIPS 180-4 SHA-256 digests via `std/sha256.gs`, 1-byte payload tamper (`err=11`), truncated archive (`err=9`), and corrupted 2×512 zero EOA block (`err=10`).

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`32`)
- `s[7938]` = `total` (`32`)
- `s[7939]` = `last_fail` (`0`)
- `s[7940]` = `ustar_codec_ok` (`1`)
- `s[7941]` = `security_guards_ok` (`1`)
- `s[7942]` = `bundle_sha256_ok` (`1`)
- `s[7943]` = `magic` (`1413567042` = `0x54415242` = `"TARB"`)
- `s[7944..7975]` = per-check `PASS(1)/FAIL(0)` flags (`1..32`)

2-run stdout SHA-256 parity (`env -i PATH=""`, 32,768 B payload): `9789d6f57ab390f3a88f328476f9635a9984267e9c221ebfa4989d364e430ac6`.
