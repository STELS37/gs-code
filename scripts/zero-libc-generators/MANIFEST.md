# GS Code — Zero-Libc Core Script Generators (`gs_audit_zero_deps.elf`)

Standalone static zero-libc x86-64 ELF64 replacement for `scripts/audit-zero-deps.mjs`.

- Links `/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s` via `ld -static --no-dynamic-linker -s -nostdlib -e _start`.
- Invariants: `DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `env -i PATH=""`, zero `.js`/`.mjs`/`.py`/`.mcpbackup` files in this directory.
- Modes: `[--root <dir>]`, `--check-elf64 <file>`, `--sha256 <file>`.
- Rebuild & verify: `sh scripts/zero-libc-generators/build_and_test.sh`.
