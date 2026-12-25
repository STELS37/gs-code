# `src-adapters-stdlib-zero-libc/phase5`

Phase 5 deterministic standalone zero-libc ELF64 pure-logic replacements for `src/adapters/`:

- `diag_reuse_gate.elf` — empty-result semantic diagnostic reuse state machine (`dependency-empty-reuse` vs `full` + `fallback`, incomplete-domain clearing) from `src/adapters/typescript-diagnostics.mjs`, plus the 8 persistent compiler host IO hooks allowlist from `src/adapters/typescript.mjs`.
- `py_migration_type_gate.elf` — exact-type normalization (`int`, `bool`, `str`/`text`, `list[int]`/`List[int]`/`ints`), constraint conflict lattice, and `BIN`/`CMP` operator allowlists from `src/adapters/python_migration.py`.

## Build & Verify
```sh
./build.sh
./verify_gate.sh
```
