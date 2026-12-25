# Zero-Copy Frame / Slice ABI v1 Gate (Phase 3)

**Status:** VERIFIED (`GS_FRAME_ABI_GATE=PASS`, `42/42` live assertions, `DET=true`, `zero_libc=1`)  
**Source Library:** `std/frame-abi.gs`  
**Specification:** `docs/ZERO_COPY_FRAME_ABI_SPEC.md`

## Artifacts

| File | Mode | Size | Entry | Flags |
|---|---|---:|---|---|
| `gs_frame_abi_region.elf` | `--region-result` | 7,932 B | `fabi_gate_region` (`--ordinal -1`) | `--regions 1 --scalars 0 --geo 64,0,0` |
| `gs_frame_abi_scalar.elf` | `--scalar-result` | 4,455 B | `fabi_gate_scalar` (`--ordinal 34`) | `--regions 1 --scalars 0 --geo 64,0,0` |
| `build_and_test.sh` | Pure POSIX gate | — | Rebuilds both ELFs, checks `DET=true` + zero-libc, runs 42 live binary assertions in `env -i PATH=""` | Zero `node`/`python`/`awk`/`perl`/`ruby`/`/tmp` |

## Coverage Summary

- **Unbounded Logical Arity (>15 scalar cap):** Executes 24 unpacked `i32` payload fields across 3 opcodes (`SUM_AND_STATS`, `WEIGHTED_SUM`, `SPLIT_HALVES` multi-slice sub-envelope) using bounded `iterate(...)` loops with zero bit-packing and zero heap allocation.
- **Boundary Cases:** Negative field values (`min`/`max`/`sum`), empty payload (`payload_len = 0`), and deterministic rolling checksum verification.
- **Fail-Closed Validation:** Verifies all 4 error codes (`1=ERR_BAD_MAGIC`, `2=ERR_BAD_VERSION`, `3=ERR_LEN_BOUNDS` for both `plen > 60` and `plen < 0`, `4=ERR_BAD_OPCODE`) on both `--region-result` and `--scalar-result` ELFs.
- **Zero-Dependency & Reproducibility:** Double-build SHA-256 bit-exact determinism (`build1 == build2`), `PT_INTERP=0`, `PT_DYNAMIC=0`, `DT_NEEDED=0`, verified via `sha256sum -c SHA256SUMS`.
