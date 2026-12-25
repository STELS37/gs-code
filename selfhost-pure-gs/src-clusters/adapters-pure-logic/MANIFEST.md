# `adapters-pure-logic` — Pure-GS Zero-Libc Core for Non-TypeScript `adapters_pure_logic_14`

Deterministic pure-GS static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`) compiled via `selfhost-pure-gs/bin/gs_driver_p3.elf`.
- `src/adapters/python.mjs` (caller: `src/graph.mjs:6`): canonical `.py` path guard (`op 0/1`) + provider contract (`op 7`). Blocked on CPython `ast`/`tokenize`/`symtable` (`python_{ast,flow,http}.py`).
- `src/adapters/python-migration.mjs` (callers: `src/migration.mjs:2`, `src/migration-native-elf.mjs:14`): `isMigrationPythonFile` (`op 2`), type norm (`op 3`), op allowlist (`op 4`), constraint lattice (`op 5`), receipt gate (`op 6`). Blocked on absent `src/adapters/python_migration.py`, `node:vm` `runInNewContext`, and sibling `src/evolution.mjs` export mismatch.
- 12 `src/adapters/typescript*.mjs` rows strictly skipped (sibling tracks / `gs_adapters_ts_unified.elf`).
