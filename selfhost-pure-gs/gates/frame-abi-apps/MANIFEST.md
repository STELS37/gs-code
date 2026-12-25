# Zero-Copy Frame / Slice ABI v1 Production Dual-Mode Parity Gate (Phase 2)

**Status:** VERIFIED (`GS_FRAME_ABI_APPS_GATE=PASS`, `apps=6/6`, `assertions=84/84`, `DET=true`, `zero_libc=1`)  
**Shared Library:** `std/frame-abi.gs` (imported via real `import std/frame-abi` + `scripts/gs-build.sh --list-deps`)  
**Specification:** `docs/ZERO_COPY_FRAME_ABI_SPEC.md`

## Production Fleet Parity Matrix (Live `env -i PATH=""` Execution)

| Production App | Entry Kernel | Scalars | Scalar ELF | Frame ABI ELF | Overhead | Parity Vectors (`z` / `nz` / `mx`) |
|---|---|---:|---:|---:|---:|---|
| `myvpn` | `mvpn_unified_migration_v326_decide` | 15 | 53,315 B | 56,668 B | +3,353 B | `60050` / `71605` / `60600` (EXACT) |
| `greenchat` | `gc26_unified_core_step` | 16 | 399,171 B | 402,588 B | +3,417 B | `90003` / `90044` / `90692` (EXACT) |
| `ledger` | `verify_ledger_record_v74` | 15 | 327,699 B | 331,116 B | +3,417 B | `19` / `12` / `12` (EXACT) |
| `slteshka` | `slteshka_security_engine_v102` | 15 | 199,891 B | 203,292 B | +3,401 B | `3010101` / `99000` / `99000` (EXACT) |
| `office-managers-os` | `om_gs_governance_v113` | 8 | 396,675 B | 399,996 B | +3,321 B | `-1` / `-1` / `-1` (EXACT) |
| `tender` | `ts_engine_v28` | 6 | 691,811 B | 695,068 B | +3,257 B | `90099` / `90001` / `90021` (EXACT) |

## Verification Guarantees

- **Zero Source Duplication:** Thin adapters in `adapters/*_frame_entry.gs` wrap live `apps/pure-gs/*/main.gs` directly via `import std/frame-abi`, leaving all legacy scalar entry points 100% untouched.
- **Bit-Exact Dual-Mode Parity:** Every app is compiled in both `--scalars N` and `--regions 1 --scalars 0 --geo 64,0,0 --region-result` modes and asserted bit-for-bit across 3 distinct vectors (`all-zeros`, `1..N`, `i*7+3`).
- **Fail-Closed Header Enforcement:** Every app adapter is verified against `ERR_BAD_MAGIC (1)`, `ERR_BAD_VERSION (2)`, `ERR_LEN_BOUNDS (3)` (both `plen = N - 1` underflow and `plen = 61` overflow), and `ERR_BAD_OPCODE (4)`.
- **Zero-Dependency Gate:** Pure POSIX `build_and_test.sh` (zero `node`/`python`/`awk`/`perl`/`ruby`/`/tmp`), double-build `DET=true`, `PT_INTERP=0`, `PT_DYNAMIC=0`, `DT_NEEDED=0`.
