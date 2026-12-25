# Pure-GS Zero-Libc Native Checkers Kernels (R10 — 6/6 Replaced, 6 `.c` Deleted)

Deterministic zero-libc pure-GS ELF64 kernels replacing **all 6 pure-logic checker `.c` files** in `integration/native-checkers-zero-libc/` with **zero new `.c` files** (C-FREEZE).

Built via:
```sh
sh scripts/gs-build.sh <kernel.gs> <kernel.elf> \
  --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result
```

ABI: binary region stdin `<u64 64><64×i32>` -> raw stdout `<64×i32>`, verified under `env -i PATH=""` (`DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`).

## Kernels (6/6)

| Kernel | Source | Size | SHA-256 | Replaced `.c` (DELETED) |
|---|---|---:|---|---|
| `native_linear_kernel.elf` | `native_linear_kernel.gs` | 13,594 B | `e41f01a6752e01321b6b9b6510cfb11dced28771f4292731fe57ae8800339ba6` | `native_linear_checker.c` |
| `native_formula_wire_kernel.elf` | `native_formula_wire_kernel.gs` | 18,378 B | `0253dad810f1142f2094d4ab6b8fb26fec41f1b18c961942855804898a56a26f` | `native_formula_wire_checker.c` |
| `native_tap_evidence_kernel.elf` | `native_tap_evidence_kernel.gs` | 10,474 B | `9bb0aeafaf0fdbebe1bde772478397f5693effb658aa6d9be9d4b09e5ae62980` | `native_tap_evidence_checker.c` |
| `native_compat_manifest_kernel.elf` | `native_compat_manifest_kernel.gs` | 7,658 B | `a671b6935145b30fde30eaa85532f855c275b80559c8c3af88a135bacf59de3e` | `native_compat_manifest_checker.c` |
| `native_integration_guard_kernel.elf` | `native_integration_guard_kernel.gs` | 7,002 B | `d61a5c1d01e81290b6e3b98fa87352a03c9062f5b0b92e5b37d79c2b05497ebe` | `native_integration_guard_checker.c` |
| `native_bench_ratio_kernel.elf` | `native_bench_ratio_kernel.gs` | 6,986 B | `a76f236e27558a26c96687e92e127eb6bd4fba5d3058cf047d51f66828a4b6f5` | `native_bench_ratio_checker.c` |

Differential parity vs legacy `.elf` binaries before `.c` deletion: **`78/78` PASS (`FAIL:0`)**.

Only `native_checkers_suite_gate.c` remains in `integration/native-checkers-zero-libc/` (the `openat`/`newfstatat` SHA-256 + ELF64 zero-libc verification harness). Legacy prebuilt `.elf` binaries are kept alongside `pure-gs/` for any external caller expecting CLI text flags.
