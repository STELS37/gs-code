# GS Code Pure-GS Staging Bundle #31

Assembled in `/tmp/gs-staging-src-bundle-31/` on `de3` (read-only copies from `next-76`..`next-78`).
Compiler: `stack101-s3-unblock/gen4` (`env -i PATH=""`, zero-libc static ELF64, `INTERP=0`, `DYN_SEC=0`).

## Contents

| Staging Dir | Core | Source Module | ELF64 (`bin/`, `0755`) | ELF64 SHA-256 | `.gs` (`src/`, `0644`) | `.gs` SHA-256 | ABI |
|---|---|---|---|---|---|---|---|
| `next-76` | `gs_tensor_kv_core` | `src/native-tensor-kv.mjs` (`14,152 B`) | `5,664 B` | `75fbc2bd076c3d6fdb39c8e5ecf93600c7a369d19a8d8965aeb77f7d225d7de9` | `3,274 B` | `e25f564d1cee6c5a6f33f5d47d0f148718f3eee1ac2a02566431d917ec46ae54` | `<8q -> <q` |
| `next-77` | `gs_machine_storage_core` | `src/native-machine-storage.mjs` (`13,698 B`) | `6,096 B` | `5bbfb5063f559fef621864b25214b532d995e5cd29929d30fa666f431c459a0f` | `3,606 B` | `f51002d593a033bb52ae1b8da783faedaffbba6ad29bbc47eababdef3f87ed31` | `<16Q -> <q` |
| `next-78` | `gs_machine_control_codegen_core` | `src/native-machine-control-codegen.mjs` (`13,666 B`) | `13,472 B` | `66e8854772a0950e7f14fdc8d2c8f51fea167c750d8db2e8dbcdce36106a9ba4` | `6,899 B` | `c5b375f9737212e0534d62b891b1402c91248b86ddc2a0e32abf173781d85360` | `<8q -> <q` |

## Totals

- ELF64 binaries: `3` (`25,232 B`)
- Pure-GS sources: `3` (`13,779 B`)
- Zero-libc static ELF64: `3/3` (`INTERP=0`, `DYN_SEC=0`)
- Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
