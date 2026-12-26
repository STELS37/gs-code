# W22 Deterministic `.rodata` Pool Deduplicator & `src/*.mjs` Bulk-Retire Audit

- **Task:** `GS-PILLAR1-W22-RODATA-SCALE-AND-SRC-MJS-BULK-RETIRE`
- **Date:** 2026-12-26
- **Artifact:** `selfhost-pure-gs/gates/rodata-dedup-engine/rodata_dedup_engine.{gs,elf}` (`47885 B`, `sha256=ac9e041e4687e60bdb2a768fefc599045e24f9d207c6325d0bd7ead4de9a329a`, `DET=true`, `INTERP=0 DYN=0`)
- **Compiler Baseline (untouched):** `selfhost-pure-gs/bin/gs_driver_p3.elf` (`dd7b224a8450ae926c139768a91bf15de72f8ba9f16ae31ab1109869c865f8e7`)

## 1. Current State Verified

- **`.rodata` multi-chunk / arena limits:**
  - `src/selfhost/record-emitter.gs:445`: `plen <= 524288` (`512 KiB`, 8 × 64 KiB chunks), `rbase + plen <= 1835008`, bit-21 `sk` flag intact (`mask = 2097151`).
  - `selfhost-pure-gs/gates/rodata-scale-gate/rodata_scale_contract_gate.elf`: `PASS` (`14/14` selftest checks).
- **Remaining `src/*.mjs` status:**
  - Tracked in git (`git ls-files '*.mjs'`): **2** (`src/cli.mjs`, `src/mcp-stdio.mjs` — `package.json` `bin` entrypoints).
  - Untracked on disk in `src/`: **35** (incl. `src/selfhost/{bootstrap-targets,describe,modules}.mjs`).
  - Policy guard ELFs already staged in `selfhost-pure-gs/gates/src-remaining-mjs-closeout/` and `selfhost-pure-gs/gates/src-remaining-mjs-w2-closeout/`.

## 2. Step 3 Implemented: Pure-GS Deterministic `.rodata` Deduplicator

Implemented `selfhost-pure-gs/gates/rodata-dedup-engine/rodata_dedup_engine.gs` (zero-libc, 3 MiB `sys_mmap_rw` arena, 16,384-slot open-addressing hash table, tiered fast-path `iterate` loops):
- Canonical FNV-1a-style 64-bit hash + length + exact byte compare (first-seen wins; collision-safe with zero false merges).
- `--selftest`: `RODATA_DEDUP_ENGINE_SELFTEST=PASS checks=12/12 fail=0` (basic dedup, forced slot-7 collision safety, 64 KiB multi-chunk boundary, 512 KiB ceiling, arena/bit-21 fail-closed checks, 2 × 100 KiB duplicate collapse to 102,400 B / 2 chunks).
- `--pool-check <path>`: reads raw NUL-terminated `.rodata` pool via `sys_openat`/`sys_read`/`sys_close`, enforces `dedup <= 524288` & `rbase + dedup <= 1835008`, fails closed on overflow (`rc=1`, `OVERFLOW`), I/O error (`rc=1`, `IO_FAIL`), or bad args (`rc=2`, `BAD_ARG`).

## 3. Real Monolith Pool Verification (`env -i PATH=""`, Bit-Exact vs Python `set()`)

| Monolith | Raw Literals | Unique (`GS == Python`) | Raw Bytes | Dedup Bytes | Saved Bytes | 64 KiB Chunks | Runtime | Headroom vs `512 KiB` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `src/cli.mjs` | `17,463` | `7,182` | `522,477 B` | `403,486 B` | **`118,991 B`** | `7` | `1189.3 ms` | `+120,802 B` |
| `src/mcp-stdio.mjs` | `8,116` | `3,915` | `180,726 B` | `149,163 B` | **`31,563 B`** | `3` | `385.3 ms` | `+375,125 B` |
| `src/evolution.mjs` | `8,922` | `2,974` | `148,895 B` | `110,709 B` | **`38,186 B`** | `2` | `418.2 ms` | `+413,579 B` |

- Synthetic overflow pool (`574,000 B` unique): `rc=1`, `RODATA_DEDUP_ENGINE=OVERFLOW` (fail-closed).
- `SHA256SUMS`: `2/2 OK`. `NEW_C=0`, `NEW_BAK=0`.
