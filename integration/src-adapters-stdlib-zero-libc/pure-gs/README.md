# Pure-GS Zero-Libc Adapter Kernels (R6–R9 — 100% Pure-Logic Coverage)

Deterministic zero-libc pure-GS ELF64 kernels covering **100% of pure-logic `.c` gates** inside `integration/src-adapters-stdlib-zero-libc/` with **zero new `.c` files** (C-FREEZE).

Built via:
```sh
sh scripts/gs-build.sh <kernel.gs> <kernel.elf> \
  --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result
```

ABI: binary region stdin `<u64 64><64×i32>` → raw stdout `<64×i32>`, verified under `env -i PATH=""` (`DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`).

## Kernels (11/11)

| Round | Kernel | Source | Size | Parity | Source `.c` Gate |
|---|---|---|---:|---|---|
| R6 | `py_path_guard_kernel.elf` | `py_path_guard_kernel.gs` | 4,794 B | 16/16 | `phase2/py_path_guard_gate.c` |
| R6 | `py_migration_type_kernel.elf` | `py_migration_type_kernel.gs` | 6,122 B | 26/26 | `phase5/py_migration_type_gate.c` |
| R7 | `cache_residency_utf16_kernel.elf` | `cache_residency_utf16_kernel.gs` | 8,106 B | 22/22 | `phase3/cache_residency_utf16_gate.c` |
| R7 | `flow_layout_kernel.elf` | `flow_layout_kernel.gs` | 7,466 B | 24/24 | `phase4/flow_layout_gate.c` |
| R7 | `migration_proof_op_kernel.elf` | `migration_proof_op_kernel.gs` | 5,338 B | 43/43 | `phase4/migration_proof_op_gate.c` |
| R8 | `adapters_fragments_kernel.elf` | `adapters_fragments_kernel.gs` | 7,978 B | 28/28 | `adapters_pure_logic_gate.c` |
| R8 | `adapters_lexical_kernel.elf` | `adapters_lexical_kernel.gs` | 19,434 B | 23/23 | `adapters_pure_logic_gate.c` |
| R8 | `stdlib_targets_meta_kernel.elf` | `stdlib_targets_meta_kernel.gs` | 5,034 B | 21/21 | `stdlib_targets_gate.c` |
| R9 | `http_method_shape_kernel.elf` | `http_method_shape_kernel.gs` | 10,026 B | 41/41 | `phase2/http_method_shape_gate.c` |
| R9 | `diag_reuse_kernel.elf` | `diag_reuse_kernel.gs` | 7,594 B | 21/21 | `phase5/diag_reuse_gate.c` |
| R9 | `ts_type_scanner_kernel.elf` | `ts_type_scanner_kernel.gs` | 18,634 B | 19/19 | `phase3/ts_type_scanner_gate.c` |

Total differential parity: **284/284** (R6: 42/42, R7: 89/89, R8: 72/72, R9: 81/81).

Only `gate/src_adapters_suite_gate.c` remains unextracted (it is the ELF/SHA256 `openat`/`fork`/`execve` harness that verifies the 10 gate binaries).

## Why `.c` CLI Shims Are Retained

`gate/src_adapters_suite_gate.elf --verify-all`, root `verify_gate.sh`, and `phase{2,3,4,5}/verify_gate.sh` invoke the legacy binaries with `argc/argv` flags (`--selftest`, `--check-py-path`, `--norm-type`, `--check-op`, `--residency`, `--utf16-len`, `--check-port-kind`, `--check-edge`, `--map-op`, `--decode-escape`, `--emit-meta`, `--validate-plan`, `--calc-weight`, `--verify-sources`, `--emit-json`, `--normalize-method`, `--check-fastapi-method`, `--check-kwarg`, `--sim`, `--check-io`, `--check-balanced`, `--count-unions`) and expect text stdout (`stdlib_targets_gate.c` also calls `openat`/`close` for `--verify-sources`). `scripts/gs-build.sh` currently emits the binary region stdin/stdout ABI (returning `rc=2` on `--selftest`). Once Pillar 1 adds `argc/argv` + text `write()` lowering, these `.c` shims can be deleted directly.
