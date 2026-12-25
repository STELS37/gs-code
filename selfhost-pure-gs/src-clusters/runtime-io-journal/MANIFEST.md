# Cluster #3: `state_journal_memory_fs` — Zero-Libc ELF64 Engine

- Scope: **107** root `src/*.mjs` files (`2,054,510 B`, `51` `node:*` builtin files) per `docs/src-root-mjs-zero-libc-plan.md` (`49983bf5`).
- Binary: `gs_runtime_io_journal.elf` (`INTERP=0 DYN_SEC=0 NEEDED=0 DET=true`).
- Reused runtime: `selfhost-pure-gs/runtime/{gs_core_runtime.h,gs_validate.h,gs_rt_arena.s,gs_rt_fs.s,gs_rt_crypto.s,gs_rt_path.s,gs_rt_kv.s}`.
- Build: `-O2 -Wall -Wextra -Werror -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -static -nostdlib --build-id=none`.

## Behavioral Ports (no stubs)
- Safe relative path validation & bounded join (`gs_path_is_safe_rel`, `gs_path_join`)
- `O_NOFOLLOW=0400000 | O_CLOEXEC` regular-file `fstat` + FIPS 180-4 SHA-256 (`sha256-file`)
- RFC 2104 HMAC-SHA-256 (`hmac-sha256`, fail-closed >4096 B)
- Hash-chained state journal append/verify (`journal-append`, `journal-verify`) with strict monotonic seq, `prev` linkage, and `gs_ct_eq` digest check
- Domain-separated binary SHA-256 Merkle tree root (`merkle-root`)
- Strict `KEY=VALUE` config line parser (`kv-parse`) & RFC 4648 Section 5 Base64URL codec (`b64url-enc`, `b64url-dec`)

## Remaining Blockers Before Deleting Cluster #3 `src/*.mjs`
All 355 root `src/*.mjs` files currently have live callers or fenced gate-table pins (`zero_all=0`, `zero_code=2` gate-table only: `native-raster-png-decode.mjs`, `native-zero-cli.mjs`) across:
- `integration/native-runtime-closure/src/gs_nr_table.h`
- `integration/core-tests-final-closure/src/gs_closure_table.h`
- `src/selfhost/bootstrap-targets.mjs` and `src/selfhost/modules.mjs`
- `test/*.test.mjs`
Zero `.mjs` files are deleted until those callers/tables cut over atomically.
