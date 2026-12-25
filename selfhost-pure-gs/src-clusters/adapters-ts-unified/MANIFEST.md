# `adapters-ts-unified` — Unified Zero-Libc Gate & Core for `src/adapters/*.mjs`

Standalone deterministic zero-libc ELF64 (`INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `O_NOFOLLOW=0400000`, `env -i PATH=""`, `-ffreestanding -fno-builtin -Wall -Wextra -Werror`) covering the **8 self-hashed `src/adapters/typescript*.mjs` files** as a single cohesive unit plus `src/adapters/python.mjs` canonical path validation.

Reuses canonical shared runtime primitives:
- `selfhost-pure-gs/runtime/gs_core_runtime.h`
- `selfhost-pure-gs/runtime/gs_validate.h`
- `selfhost-pure-gs/runtime/gs_rt_fs.s`

## Covered Adapters (`8` self-hashed TypeScript + `1` Python path guard)
1. `src/adapters/typescript.mjs` (self-hash table order & uniqueness)
2. `src/adapters/typescript-cache.mjs`
3. `src/adapters/typescript-flow.mjs`
4. `src/adapters/typescript-http.mjs` (canonical HTTP method allowlist)
5. `src/adapters/typescript-diagnostics.mjs` (empty-result reuse state machine)
6. `src/adapters/typescript-types.mjs`
7. `src/adapters/typescript-fragments.mjs` (Merkle snapshot & locality invariants)
8. `src/adapters/typescript-lexical.mjs`
9. `src/adapters/python.mjs` (canonical relative `.py` path guard)

## Usage
- `env -i PATH="" ./gs_adapters_ts_unified.elf --selftest`
- `env -i PATH="" ./gs_adapters_ts_unified.elf --verify /srv/projects/gs-code`
