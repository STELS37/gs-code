# Agentic Arena v2 Expansion Scorecard (830 Tasks)

- Date: 2026-12-25 (UTC)
- Scope: `benchmarks/agentic-arena/` expansion (`821..830`), receipts in `benchmarks/agentic-arena/arena830_receipts.tsv`.
- Under-tested `std/` modules exercised (previously 1 use each in Arena):
  - `std/elf64_ehdr_check`, `std/macho64_hdr`, `std/nvme_sqe_hdr`, `std/scsi_cdb_hdr`, `std/zfs_uber_hdr`, `std/gpt_hdr_check`, `std/btrfs_sb_hdr`, `std/ext4_superblock`, `std/rtsp_status` (all transitively exercising `std/hdr_status`).
- Live compile & parity verification (`821..830`):
  - Compiler: `./scripts/gs-build.sh --regions 0 --scalars 2 --scalar-result` directly (no workarounds).
  - Execution: `env -i PATH=""` with little-endian 2x `u64` stdin and `i64` stdout.
  - Result: **`10/10 PASS`**, `DET=true` (`10/10` identical double-build SHA-256), `zero_libc=true` (`INTERP=0 DYNAMIC=0 NEEDED=0`), `0` new `.c` files.

| Task | Code | Inputs `(a, b)` | Exp | Act | DET | zero-libc | SHA-256 (prefix) |
|---|---|---:|---:|---:|:---:|:---:|---|
| `821_elf64_hdr_nvme_v2_combo` | `ELFNVM` | `64, 64` | `134` | `134` | true | true | `0115c48cd142` |
| `822_macho64_hdr_scsi_v2_combo` | `MCHCSS` | `32, 10` | `48` | `48` | true | true | `0691cbcb5255` |
| `823_zfs_uber_btrfs_v2_combo` | `ZFSBTR` | `128, 4096` | `4230` | `4230` | true | true | `2e3888dea1d8` |
| `824_gpt_hdr_ext4_v2_combo` | `GPTEX4` | `512, 4096` | `4614` | `4614` | true | true | `237d7da1de50` |
| `825_rtsp_http_elf64_v2_combo` | `RTSP64` | `200, 64` | `270` | `270` | true | true | `d354dec8cfd1` |
| `826_scsi_cdb_nvme_v2_combo` | `SCSNVM` | `16, 12` | `34` | `34` | true | true | `3cb4cc2d11d7` |
| `827_btrfs_pow2_ext4_v2_combo` | `BTRPOW` | `4096, 16384` | `20486` | `20486` | true | true | `674f55446843` |
| `828_gpt_rev_zfs_ver_v2_combo` | `GPTZFS` | `92, 128` | `226` | `226` | true | true | `ff0664c23dd7` |
| `829_macho64_arm64_rtsp_v2_combo` | `MCHRT2` | `64, 404` | `474` | `474` | true | true | `01928f3716d6` |
| `830_fs_hdr_quad_guard_v2_combo` | `FSQUAD` | `64, 4096` | `4166` | `4166` | true | true | `d9820efce5e4` |
