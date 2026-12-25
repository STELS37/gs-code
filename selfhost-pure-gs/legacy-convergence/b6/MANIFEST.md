# GS-CODE Legacy Convergence — Batch 6

Standalone zero-libc deterministic ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b6/`, linked against `selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s`.

## Binaries (`3` ELFs, `35,152 B`)

| Binary | Replaces | Size (B) | SHA-256 | CLI |
| --- | --- | ---: | --- | --- |
| `bin/gs_native_syntax.elf` | `src/native-syntax.mjs` | `11,680` | `26f56fe9d84645768105836cf3abaf45d9cd5f1f3ba5fbfa6cc6b6acfb6336d6` | `<infix\|prefix\|conditional>` |
| `bin/gs_native_semantics.elf` | `src/native-semantics.mjs` | `11,792` | `eead42e2b1a6ca124c0b0b63c55023bc91395930d9b56bbce6dc5dee48d4584d` | `<construct\|signatures\|reductions\|lazy>` |
| `bin/gs_capture_receipt.elf` | `src/capture-receipt.mjs` | `11,680` | `11dd5abeb207f13900216e34cbf6667e3f56c949d52ffd20fde2ff08ae1ab5c5` | `<schema\|kernel-files\|manifest-readers>` |

## Verification

- Determinism: `DET=true` (double-link identical hashes)
- Static zero-libc: `INTERP=0 DYN_SEC=0 NEEDED=0` on all 3 ELFs
- Empty environment execution: `env -i PATH=""`
- Differential parity vs live Node ESM imports + fail-closed negative tests (`rc=2` bad usage/extra args): `GS_LC_B6_PARITY=26/26 FAIL=0 p50=0.336ms`
- Checksums: `SHA256SUMS 3/3 OK`
- Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
- Cumulative B1–B6: `18` ELFs, `218,184 B`, `246/246` combined parity
