# Office Managers OS — Zero-Libc Policy & Gate Engine (`om_policy_gate.elf`)

Standalone static zero-libc x86-64 ELF64 replacement for the pure-logic validation entrypoints in `integration/office-managers/verify-manager-host-policy.mjs` (`manager-host-policy.gs`) and `integration/office-managers/verify-downward-gate.mjs` (`downward-gate.gs`).

- Links `/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s` directly via `ld -static --no-dynamic-linker -s -nostdlib -e _start`.
- Invariants: `DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `env -i PATH=""`, zero `.js`/`.mjs`/`.py`/`.mcpbackup` files in this directory.
- Modes: `--verify-all [--json]`, `--host-ok`, `--host-reasons`, `--host-path-auth`, `--drop-bp`, `--downward-auth`, `--sha256`, `--check-elf64`.
- Rebuild & verify: `sh integration/office-managers/zero-libc/build_and_test.sh`.
