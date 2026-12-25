# Cluster #4: `language_proof_records_other` — Zero-Libc ELF64 Engine

- Scope: **133** root `src/*.mjs` files (`2,825,894 B`, `45` `node:*` builtin files) per `docs/src-root-mjs-zero-libc-plan.md` (`49983bf5`).
- Binary: `gs_lang_proof_records.elf` (`INTERP=0 DYN_SEC=0 NEEDED=0 DET=true`).
- Reused runtime: `selfhost-pure-gs/runtime/{gs_core_runtime.h,gs_validate.h,gs_rt_arena.s,gs_rt_fs.s,gs_rt_crypto.s,gs_rt_json.s,gs_rt_path.s}`.
- Build: `-O2 -Wall -Wextra -Werror -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -static -nostdlib --build-id=none`.

## Behavioral Ports (no stubs)
- Strict RFC 8259 JSON validator (`json-validate`, `json-validate-file` with `O_NOFOLLOW=0400000` & duplicate-key fail-closed `-2`)
- Canonical RFC 8259 JSON object serializer (`json-emit-kv`)
- Strict signed 64-bit integer parser (`i64-parse`, rejects `+`, whitespace, leading zeros, `-0`, overflow)
- Content-addressed record identity (`record-id`, domain-separated `SHA-256(kind || "\0" || payload)`)
- Proof commitment & constant-time verifier (`proof-commit`, `proof-verify` via `gs_ct_eq`)
- Deterministic expression lexer/tokenizer (`lex-count`, fail-closed on unclosed string & control chars)
- Constant-time string compare (`ct-eq`) & strict RFC 4648 Base64 codec (`b64-enc`, `b64-dec`)

## Remaining Blockers Before Deleting Cluster #4 `src/*.mjs`
All 355 root `src/*.mjs` files currently have live callers or fenced gate-table pins (`zero_all=0`, `zero_code=2` gate-table only: `native-raster-png-decode.mjs`, `native-zero-cli.mjs`) across:
- `integration/native-runtime-closure/src/gs_nr_table.h`
- `integration/core-tests-final-closure/src/gs_closure_table.h`
- `src/selfhost/bootstrap-targets.mjs` and `src/selfhost/modules.mjs`
- `test/*.test.mjs`
Zero `.mjs` files are deleted until those callers/tables cut over atomically.
