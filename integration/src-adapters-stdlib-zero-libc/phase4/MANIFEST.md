# `src-adapters-stdlib-zero-libc/phase4`

Phase 4 deterministic standalone zero-libc ELF64 pure-logic replacements for `src/adapters/`:

- `migration_proof_op_gate.elf` — operator mapping (`13` tokens), escape decoder (`7` special escapes + identity fallback), result-type inference, and version metadata (`typescript-data-path-reference-v2`) from `src/adapters/typescript-migration-proof.mjs`.
- `flow_layout_gate.elf` — flow port kind allowlist (`parameter`, `return`, `storage`), edge self-loop suppression, rebind location equality, and Python `Scope.binding_scope` lexical resolution skipping `class` scopes shared by `src/adapters/typescript-flow.mjs` and `src/adapters/python_flow.py`.

## Build & Verify
```sh
./build.sh
./verify_gate.sh
```
