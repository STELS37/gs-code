# Agentic Arena v2 Expansion Scorecard (820 Tasks)

- Date: 2026-12-25 (UTC)
- Scope: `std/manifest.tsv` (`std/hdr_status` fix) + `benchmarks/agentic-arena/` expansion (`811..820`), receipts in `benchmarks/agentic-arena/arena820_receipts.tsv`.
- Stdlib manifest fix:
  - Added missing `std/hdr_status` row to `std/manifest.tsv` (module file `std/hdr_status.gs` was already present and pinned in `std/SHA256SUMS` at line 232).
  - `std/SHA256SUMS`: `232/232 OK`.
  - `std/verify_stdlib_suite.elf`: **`STDLIB_SUITE_DEFAULT 1622/1622` (`RC=0`)**.
  - `scripts/gs-build.sh`: smoke test green with zero workaround flags.
- Live compile & parity verification (`811..820`):
  - Compiler: `./scripts/gs-build.sh --regions 0 --scalars 2 --scalar-result` directly (no import stripping or workarounds).
  - Execution: `env -i PATH=""` with little-endian 2x `u64` stdin and `i64` stdout.
  - Result: **`10/10 PASS`**, `DET=true` (`10/10` identical double-build SHA-256), `zero_libc=true` (`INTERP=0 DYNAMIC=0 NEEDED=0`), `0` new `.c` files.

| Task | Code | Inputs `(a, b)` | Exp | Act | DET | zero-libc | SHA-256 (prefix) |
|---|---|---:|---:|---:|:---:|:---:|---|
| `811_hdr_bemit_http_ok_v2_combo` | `HBHOK` | `1, 2048` | `2055` | `2055` | true | true | `1d9b18c6b7ef` |
| `812_hdr_bemit_http_err_codes_v2_combo` | `HBHER` | `32, 64` | `102` | `102` | true | true | `23656674f784` |
| `813_hdr_bemit_http_page_sizes_v2_combo` | `HBHPG` | `128, 4096` | `4230` | `4230` | true | true | `24c02ef97cff` |
| `814_hdr_bemit_ipc_u64_len_v2_combo` | `HBIUL` | `20, 1` | `27` | `27` | true | true | `a6b4aa578265` |
| `815_hdr_bemit_ipc_semver_cmp_v2_combo` | `HBISM` | `2, 1` | `9` | `9` | true | true | `b56689a19290` |
| `816_hdr_bemit_http_pack16_v2_combo` | `HBHPK` | `16, 8` | `30` | `30` | true | true | `97f65a42a22f` |
| `817_hdr_bemit_ipc_semver_errs_v2_combo` | `HBISE` | `2, 3` | `11` | `11` | true | true | `9d94bf7999e7` |
| `818_hdr_validate_small_consts_v2_combo` | `HVLSM` | `4, 12` | `22` | `22` | true | true | `030d4d6fe1ae` |
| `819_hdr_validate_dec_and_hex_v2_combo` | `HVLHX` | `57, 70` | `133` | `133` | true | true | `fd0bcecb30d5` |
| `820_hdr_bemit_http_ipc_bridge_v2_combo` | `HBRDG` | `4096, 128` | `4230` | `4230` | true | true | `db7cf3de346b` |
