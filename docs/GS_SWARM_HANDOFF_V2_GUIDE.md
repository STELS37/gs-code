# GS Swarm Handoff v2 Guide

Single pure-GS zero-libc coordination CLI for multi-agent work over `CONTINUATION.jsonl` (v2, backward-compatible with v1 records).

- **Binary**: `tools/gs-canon/gs_continuation.elf` (built from `tools/gs-canon/gs_continuation.gs`, `--cli --regions 0 --scalars 0`, `DET=2/2`, zero-libc).
- **Entrypoint**: `scripts/gs handoff <subcommand> ...` (`scripts/gs handoff --json` remains on `scripts/gs-impact-engine.py handoff`).
- **Concurrency & Atomicity**: mutating commands acquire a blocking `LOCK_EX` on `<jsonl>.lock`, read after lock acquisition, write to `<jsonl>.tmp.<pid>`, `fsync`, and atomically `rename` back before `LOCK_UN`.
- **Cycle Guard**: 3-color iterative DFS rejects self-loops and multi-node cycles in `depends_on` (`rc=8`, `GS_CONT_ERR CYCL`) on `check`, `claim`, and `next`. Diamond DAGs are accepted.

## Commands

| Command | Arguments | Behavior |
|---|---|---|
| `check` | `<jsonl>` | Validates v1/v2 schema, counts `v2=<N>`, checks `depends_on` cycles (`rc=0` ok, `rc=1` malformed, `rc=8` cycle). |
| `next` | `<jsonl>` | Dependency-aware ready queue: prints only `active`/`queued` items whose `depends_on` entries are all `done`/`completed`. |
| `claim` | `<jsonl> <id> <agent> <ttl_sec> <now_ts>` | Atomically sets `owner_lock` with `expires_at = now_ts + ttl_sec` if unlocked, expired, or same agent, and deps are done. |
| `release` | `<jsonl> <id> <agent> <now_ts>` | Clears `owner_lock` to `null` if unlocked, expired, or owned by `<agent>`. |
| `done` | `<jsonl> <id> <owner> <commit_sha>` | Closes task (`status: "done"`), clears `owner_lock: null`, records `done_sha: "<commit_sha>"`. Fails closed if missing (`rc=3`), locked by another owner (`rc=4`), or already done (`rc=9`). |
| `add-idea` | `<jsonl> <id> <next_step> <verify>` | Appends a new v2 `queued` idea record; fails closed on duplicate ID (`rc=6`, `GS_CONT_ERR DUPI`). |
| `gc-locks` | `<jsonl> <now_ts>` | Clears all expired `owner_lock` entries (`expires_at <= now_ts`) to `null`; prints `GS_CONT_GC_OK c=<N>`. |
| `--selftest` | — | Runs built-in v1 positive/negative and cycle positive/negative self-tests (`GS_CONT_ST_OK`). |

## Exit Codes

`0` OK · `1` malformed JSONL · `2` unreadable file · `3` `NOID` · `4` `LOCK` · `5` `DEPS` · `6` `DUPI` · `7` `IOER`/`LKER` · `8` `CYCL` · `9` `DONE`

## Contract Test

```sh
./bootstrap/gs-seed.x86_64.elf build tools/gs-canon/gs_continuation_suite.gs /tmp/gs_continuation_suite.elf && /tmp/gs_continuation_suite.elf
```

Registered in `ci/mandatory-checks.json` as `test-gs-swarm-handoff-v2`.
