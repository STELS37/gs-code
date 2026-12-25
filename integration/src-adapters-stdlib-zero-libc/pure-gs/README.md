# Pure-GS Zero-Libc Adapter Kernels (R6 + R7)

Deterministic zero-libc pure-GS ELF64 kernels extracted from `integration/src-adapters-stdlib-zero-libc/` with **zero new `.c` files** (C-FREEZE).

Built via:
```sh
sh scripts/gs-build.sh <kernel.gs> <kernel.elf> \
  --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result
```

ABI: binary region stdin `<u64 64><64×i32>` → raw stdout `<64×i32>`, verified under `env -i PATH=""` (`DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`).

## Kernels

| Kernel | Source | Size | Parity | Source `.c` Gate |
|---|---|---:|---|---|
| `py_path_guard_kernel.elf` | `py_path_guard_kernel.gs` | 4,794 B | 16/16 | `phase2/py_path_guard_gate.c` |
| `py_migration_type_kernel.elf` | `py_migration_type_kernel.gs` | 6,122 B | 26/26 | `phase5/py_migration_type_gate.c` |
| `cache_residency_utf16_kernel.elf` | `cache_residency_utf16_kernel.gs` | 8,106 B | 22/22 | `phase3/cache_residency_utf16_gate.c` |
| `flow_layout_kernel.elf` | `flow_layout_kernel.gs` | 7,466 B | 24/24 | `phase4/flow_layout_gate.c` |
| `migration_proof_op_kernel.elf` | `migration_proof_op_kernel.gs` | 5,338 B | 43/43 | `phase4/migration_proof_op_gate.c` |

Total differential parity: **131/131** (R6: 42/42, R7: 89/89).

## Why `.c` CLI Shims Are Retained

`gate/src_adapters_suite_gate.elf --verify-all` and `phase{2,3,4,5}/verify_gate.sh` invoke the legacy binaries with `argc/argv` flags (`--selftest`, `--check-py-path`, `--norm-type`, `--check-op`, `--residency`, `--utf16-len`, `--check-port-kind`, `--check-edge`, `--map-op`, `--decode-escape`, `--emit-meta`) and expect text stdout. `scripts/gs-build.sh` currently emits the binary region stdin/stdout ABI (returning `rc=2` on `--selftest`). Once Pillar 1 adds `argc/argv` + text `write()` lowering, these `.c` shims can be deleted directly.
