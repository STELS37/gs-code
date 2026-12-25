# `docs-bridge-zero-libc` — Standalone Zero-Libc ELF64 for `documentation.mjs` & `migration-host-bridge.mjs`

Replaces `src/documentation.mjs` (Markdown escaping, table projection, generated header detection) and provides identifier sanitization and TS/Python type-mapping parity for `src/migration-host-bridge.mjs`.

Reuses:
- `selfhost-pure-gs/runtime/gs_core_runtime.h`
- `selfhost-pure-gs/runtime/gs_validate.h`
- `selfhost-pure-gs/runtime/gs_rt_fs.s`

## Usage
- `env -i PATH="" ./gs_docs_bridge.elf --selftest`
- `env -i PATH="" ./gs_docs_bridge.elf --escape <text>`
- `env -i PATH="" ./gs_docs_bridge.elf --is-generated <file>`
- `env -i PATH="" ./gs_docs_bridge.elf --js-ident <name>`
- `env -i PATH="" ./gs_docs_bridge.elf --py-ident <name>`
