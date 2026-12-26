# f2fs-sb-pure-gs

Standalone deterministic Pure-GS zero-libc Linux F2FS (Flash-Friendly File System) Superblock parser and security verifier.

## Artifacts
- `f2fs_sb_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, no bit-31 signed shifts, no `std/` modifications).
- `f2fs_sb_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`15210` bytes, SHA-256 `2aeaddab0dfab223c0260d48d4a50b7cd79fcb3018aeb9f381d2703f8164b117`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`).
- `SHA256SUMS` — checksums for `f2fs_sb_pure_gs_gate.gs`, `f2fs_sb_pure_gs_gate.elf`, and `README.md`.

## Security & Framing Checks (42/42 PASS)
- Exact LE magic `0xF2F52010` (`0x10 0x20 0xF5 0xF2`) at offset 0 (`err=1`).
- `major_ver == 1` (`err=2`).
- `log_sectorsize` in `9..12` (`err=3`).
- `log_sectors_per_block == 12 - log_sectorsize` (`err=4`).
- `log_blocksize == 12` (`block_size == 4096`, `err=5`).
- `log_blocks_per_seg == 9` (`512` blocks/seg, `err=6`).
- `segs_per_sec >= 1` and `secs_per_zone >= 1` (`err=7`).
- `checksum_offset` 4-byte aligned and `<= 4092` (`err=8`).
- Non-zero 16-byte `uuid` (`err=9`).
- Anti-overflow `segment_count > 0` and `ckpt + sit + nat + ssa + main <= segment_count` (`err=10`).
- Strictly monotonic, non-zero, non-overlapping `cp_blkaddr < sit_blkaddr < nat_blkaddr < ssa_blkaddr < main_blkaddr` (`err=11`).
- `root_ino >= 3` (`err=12`).

## Verification
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/f2fs-sb-pure-gs/f2fs_sb_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/f2fs-sb-pure-gs/f2fs_sb_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- `SUMMARY`: `(1, 42, 42, 0, 1, 1, 1, 1177700179)` (`0x46324653` = `"F2FS"`).
- `env -i PATH=""` 2-run output SHA-256 parity: `5ab4d380644ab665bbf45c628e7f831fcfcb4bff856e2d6d887b40845dbc6724` (`PARITY=true`).
