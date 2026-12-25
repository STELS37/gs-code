# `src/*.mjs` Atomic Retirement Readiness Verifier

- **Binary:** `gs_src_retire_check.elf`
- **Map:** `src_mjs_cutover_map.tsv` (`374/374` files: `355` root `src/*.mjs` + `5` `src/stdlib/*.mjs` + `14` `src/adapters/*.mjs`)
- **Reused Runtime:** `selfhost-pure-gs/runtime/{gs_core_runtime.h,gs_validate.h,gs_rt_fs.s}`
- **Hardening:** `INTERP=0 DYN_SEC=0 NEEDED=0 DET=true`, `O_NOFOLLOW=0400000 | O_CLOEXEC`, `lstat`/`fstat` regular-file enforcement, `..` traversal rejection, direct `getdents64` orphan check, `env -i PATH=""`

## Verified Replacement ELFs (6/6)
- `selfhost-pure-gs/src-clusters/compiler-codegen/gs_compiler_codegen.elf`
- `selfhost-pure-gs/src-clusters/tensor-visual/gs_tensor_visual_core.elf`
- `selfhost-pure-gs/src-clusters/runtime-io-journal/gs_runtime_io_journal.elf`
- `selfhost-pure-gs/src-clusters/lang-proof-records/gs_lang_proof_records.elf`
- `integration/src-adapters-stdlib-zero-libc/stdlib_targets_gate.elf`
- `integration/src-adapters-stdlib-zero-libc/adapters_pure_logic_gate.elf`

## Usage
- `env -i PATH="" ./gs_src_retire_check.elf --selftest`
- `env -i PATH="" ./gs_src_retire_check.elf --verify /srv/projects/gs-code ./src_mjs_cutover_map.tsv`
