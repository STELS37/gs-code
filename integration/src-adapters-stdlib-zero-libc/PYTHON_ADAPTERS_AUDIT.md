# Python Adapters Pure-GS Audit (`src/adapters/python_{ast,flow,http}.py`)

- **Date:** 2026-12-25
- **Scope:** `src/adapters/python.mjs`, `src/adapters/python_ast.py` (210 lines, 9,307 B), `src/adapters/python_flow.py` (359 lines, 17,317 B), `src/adapters/python_http.py` (175 lines, 8,018 B)
- **Constraint:** C-FREEZE (zero new `.c` files), zero worktrees/branches, zero `.bak*` clutter

## Verdict

The 3 `src/adapters/python_*.py` runtime helpers **cannot be safely retired yet**. All deterministic post-parse invariant/policy checks are already verified in pure-GS zero-libc ELFs, but none of the repo's ELFs parse arbitrary Python source bytes into an AST, tokenize PEP 263 / UTF-16 positions, or build Python `symtable` scopes.

## Verified Pure-GS & Zero-Libc Coverage

- `selfhost-pure-gs/bin/gs_py_ast_gate_w6.elf` (3,472 B, `<16q>` LE64 stdin -> `<q>` LE64 stdout, `env -i PATH=""`): covers path safety, root containment, decode/encoding flags, parse/syntax-error flags, digest/UTF-16/byte length bounds, no-import/no-exec flags, node/edge/files/modules invariants (0 or fail-closed `1061..1068`).
- `selfhost-pure-gs/bin/gs_py_flow_gate_w6.elf` (3,488 B, `<16q>` LE64 stdin -> `<q>` LE64 stdout, `env -i PATH=""`): covers `gs-code/flow-v1` schema, port IDs/owners, self-loops, dangling edges, candidate certainty, evidence, boundaries, symtable/scope/sort invariants (0 or fail-closed `1081..1088`).
- `selfhost-pure-gs/bin/gs_py_http_gate_w6.elf` (3,680 B, `<16q>` LE64 stdin -> `<q>` LE64 stdout, `env -i PATH=""`): covers HTTP method validity, literal route path, decorator/response completeness, dict/str-key/yield rules, primitive types, no-import/no-exec flags, counters (0 or fail-closed `1101..1108`).
- Live parity check: `W6_PY_GATES_STDIN_LE64_PARITY=12/12` (4 cases per ELF: 1 PASS + 3 fail-closed rejections).
- `bash integration/src-adapters-stdlib-zero-libc/gate/verify_gate.sh`: `SRC_ADAPTERS_SUITE_GATE=PASS:10/10 FAIL:0`, `SRC_ADAPTERS_UNIFIED_GATE_VERIFY=PASS:8 FAIL:0` (covers `py_path_guard_gate.elf`, `http_method_shape_gate.elf`, `cache_residency_utf16_gate.elf`, `flow_layout_gate.elf`, `py_migration_type_gate.elf`).
- `node --check src/adapters/python.mjs`: exit `0`.

## Minimum Remaining Python Stdlib Dependencies

1. `src/adapters/python_ast.py`: CPython `ast` + `tokenize` (PEP 263 decoding, AST node/declaration/edge/effect extraction, UTF-16 column spans).
2. `src/adapters/python_flow.py`: CPython `ast` + `symtable` (lexical scope tables, candidate parameter/storage/result/control flow edges).
3. `src/adapters/python_http.py`: CPython `ast` (FastAPI app decorator AST inspection, literal extraction, response-shape classification).

## Retirement Path

Replace `spawnSync("python3", ...)` in `src/adapters/python.mjs` only after a pure-GS Python lexer, parser/AST, and `symtable` equivalent reaches exact parity against `python_{ast,flow,http}.py` (zero new `.c` files).
