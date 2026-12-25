# Cluster #1: `compiler_codegen_machine` — Zero-Libc ELF64 Engine

- Scope: **53** root `src/*.mjs` files (`713,619 B`, `20` `node:*` builtin files) per `docs/src-root-mjs-zero-libc-plan.md` (`49983bf5`).
- Binary: `gs_compiler_codegen.elf` (`27,904 B`, `INTERP=0 DYN_SEC=0 NEEDED=0 DET=true`, sha256 `dae96e477a545601a0b54732250ecd2d0c6183f1a1f72b980c7c510a6c3675ed`).
- Reused runtime: `selfhost-pure-gs/runtime/{gs_core_runtime.h,gs_validate.h,gs_rt_arena.s,gs_rt_fs.s,gs_rt_crypto.s}`.
- Build: `-O2 -Wall -Wextra -Werror -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -static -nostdlib --build-id=none`.

## Behavioral Ports (no stubs)
- `src/native-machine-targets.mjs` → `target-info <x86_64-sysv|armv7m-thumb|riscv32-ilp32>`
- `src/native-machine-values.mjs` → `word <1..64> <op> <a> [b]` (SMT-LIB bit-vector semantics)
- `src/native-machine-x86.mjs` → `x86-mov`, `x86-const`, `x86-lea-off`
- `src/native-machine-riscv.mjs` → `rv32-const`
- `src/native-machine-thumb.mjs` → `thumb-const`, `thumb-mov`
- `src/migration-elf-scanner.mjs` → `elf-scan <path>` (`O_NOFOLLOW=0400000 | O_CLOEXEC`, regular-file `fstat`, ELF64 LE header + in-process `gs_sha256`)

## Verification (`env -i PATH=""`)
- `GS_COMPILER_CODEGEN_SELFTEST=PASS checks=8/8`
- Differential parity & fail-closed negative checks: **23/23 PASS** (incl. `O_NOFOLLOW` symlink rejection, bad ELF magic, invalid target/width)
- Hygiene: `SHA256SUMS 5/5 OK`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

## Remaining Blockers Before Deleting Cluster #1 `src/*.mjs`
Cluster #1 `src/*.mjs` files are intentionally retained for this commit because sibling-owned fenced directories still reference them:
- `integration/native-runtime-closure/src/gs_nr_table.h`
- `integration/core-tests-final-closure/src/gs_closure_table.h`
- `src/selfhost/bootstrap-targets.mjs` and `src/selfhost/modules.mjs`
- `test/native-*.test.mjs`
Retire all 53 files atomically once those fenced tables/imports cut over to `gs_compiler_codegen.elf`.
