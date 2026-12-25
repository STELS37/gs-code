# Agentic Arena v2 Expansion Scorecard (810 Tasks)

- Date: 2026-12-25 (UTC)
- Scope: `benchmarks/agentic-arena/` expansion (`801..810`), receipts in `benchmarks/agentic-arena/arena810_receipts.tsv`.
- Manifest validation (`sh benchmarks/agentic-arena/validate-arena.sh`):
  - `AGENTIC_ARENA_ALL_PASS passed=30/30 o_nofollow=true`
  - `AGENTIC_ARENA_V2_VALIDATE=PASS total=810 baseline=30 extended=780 legacy_virtual_imports=2`
- Existing suites & checksums (untouched):
  - `integration/agentic-arena/SHA256SUMS`: `11/11 OK`
  - `gs_arena_test_runner.elf --suite`: `ARENA_SUITE_TESTS=9/9` (`INTERP=0 DYN_SEC=0 NEEDED=0`)
  - `benchmarks/agentic-arena/abi-v2-real-e2e/SHA256SUMS`: `16/16 OK`
  - `benchmarks/agentic-arena/SHA256SUMS`: untouched & verified by `validate-arena.sh`
- Live compile & parity verification (`801..810`):
  - Compiler: `./scripts/gs-selfhost-compile.sh --regions 0 --scalars 2 --scalar-result` (inlined `bemit_*_magic` + `std/validate.gs` / `std/semver.gs` with `import` stripped in `/tmp`, zero edits to `std/`).
  - Execution: `env -i PATH=""` with little-endian 2x `u64` stdin and `i64` stdout.
  - Result: **`10/10 PASS`**, `DET=true` (`10/10` identical double-build SHA-256), `zero_libc=true` (`INTERP=0 DYNAMIC=0 NEEDED=0`), `0` new `.c` files.
  - Note: caught and fixed an upper-bound assumption in `804_bemit_http_hex32_prefix_v2_combo.gs` (`std_val_is_hex32_prefix_len` checks `len >= 32` with no upper cap, so `65 -> 1`, `31 -> 0`, `0 -> 0`).
- Sibling-owned note (untouched):
  - `scripts/gs-build.sh` currently reports `unknown stdlib module 'std/hdr_status' (not in std/manifest.tsv)` (in sibling-owned `std/`); direct `gs-selfhost-compile.sh` verification bypasses full manifest loading without modifying `std/`.

| Task | Code | Inputs `(a, b)` | Exp | Act | DET | zero-libc | SHA-256 (prefix) |
|---|---|---:|---:|---:|:---:|:---:|---|
| `801_bemit_http_sha256_len_v2_combo` | `BHTSHL` | `64, 1` | `71` | `71` | true | true | `4bd0e63e9a45` |
| `802_bemit_http_hex_lower_v2_combo` | `BHTHXL` | `97, 57` | `160` | `160` | true | true | `397962995362` |
| `803_bemit_http_hex_any_v2_combo` | `BHTHXA` | `70, 102` | `178` | `178` | true | true | `a02e4d4ab33d` |
| `804_bemit_http_hex32_prefix_v2_combo` | `BHTH32` | `32, 1` | `39` | `39` | true | true | `6e36ed765b44` |
| `805_bemit_http_slug_char_v2_combo` | `BHTSLG` | `122, 45` | `173` | `173` | true | true | `ebacdccc581d` |
| `806_bemit_ipc_dec_digit_v2_combo` | `BIPDEC` | `48, 57` | `111` | `111` | true | true | `cfa01c1269d5` |
| `807_bemit_ipc_pos_int_head_v2_combo` | `BIPPOS` | `49, 3` | `58` | `58` | true | true | `0b4462a4efd7` |
| `808_bemit_ipc_eq_enum3_v2_combo` | `BIPEN3` | `7, 7` | `20` | `20` | true | true | `01dacb29bd54` |
| `809_bemit_ipc_u64_step_v2_combo` | `BIPU64` | `18, 5` | `29` | `29` | true | true | `2f6e4d447dbe` |
| `810_bemit_ipc_ident_char_v2_combo` | `BIPIDN` | `65, 1` | `72` | `72` | true | true | `0a88f2414b67` |
