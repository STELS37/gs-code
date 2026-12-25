# Cluster #3: `state_journal_memory_fs` Zero-Libc Engine

- **Binary:** `gs_runtime_io_journal.elf`
- **Plan Anchor:** `docs/src-root-mjs-zero-libc-plan.md` Cluster #3 (`107` root `src/*.mjs` files, `2,054,510 B`, `51` `node:*` builtin files)
- **Reused Runtime:** `selfhost-pure-gs/runtime/{gs_core_runtime.h,gs_validate.h,gs_rt_arena.s,gs_rt_fs.s,gs_rt_crypto.s}`
- **Hardening:** `INTERP=0 DYN_SEC=0 NEEDED=0 DET=true`, `O_NOFOLLOW=0400000 | O_CLOEXEC`, `fstat` regular-file enforcement, atomic temp+`fsync`+`lstat`+`rename`, constant-time `gs_ct_eq`, `env -i PATH=""`

## Behavioral Subcommands
- `selftest` — in-process checks (arena ABI, FIPS 180-4 SHA-256 KAT, constant-time compare, path traversal guard, delimiter guard, hash-chained journal verify, tamper rejection, canonical KV sort/duplicate guard)
- `atomic-write <path> <payload>` — symlink-safe atomic write via `O_CREAT|O_EXCL|O_NOFOLLOW` temp file, `fsync`, `lstat` re-check, `rename`
- `safe-read <path>` — fail-closed `O_NOFOLLOW` regular-file read + SHA-256 digest
- `journal-init <journal_path>` — initialize `GSJ1` genesis WAL record with SHA-256 hash chain
- `journal-append <journal_path> <payload>` — verify entire existing chain before atomic append
- `journal-verify <journal_path>` — strict monotonic seq + constant-time chain integrity check
- `mem-kv-verify <snapshot_path>` — strict sorted unique KV snapshot + optional `#SHA256=` trailer verification

## Blocker Note
Root `src/*.mjs` files are retained until fenced caller references clear (`integration/native-runtime-closure/src/gs_nr_table.h`, `integration/core-tests-final-closure/src/gs_closure_table.h`, `src/selfhost/bootstrap-targets.mjs`, `src/selfhost/modules.mjs`, `test/native-*.test.mjs`).
