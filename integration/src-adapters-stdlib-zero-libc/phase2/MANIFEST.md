# `src-adapters-stdlib-zero-libc/phase2`

Phase 2 deterministic standalone zero-libc ELF64 pure-logic replacements for `src/adapters/`:

- `http_method_shape_gate.elf` — HTTP method normalization (9 canonical methods), strict lowercase FastAPI decorator validation, shape-altering kwarg completeness guard (7 named kwargs + `**kwargs`), and primitive kind mapping shared by `src/adapters/typescript-http.mjs` and `src/adapters/python_http.py`.
- `py_path_guard_gate.elf` — canonical relative `.py` path guard from `src/adapters/python.mjs` (`sources()`) and Python migration metadata (`python-closed-scalar-v2`, `gs-code/migration-file-v1`) from `src/adapters/python-migration.mjs`.

## Build & Verify
```sh
./build.sh
./verify_gate.sh
```
