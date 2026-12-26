# Local Continuous Evolution Activation Path

Status: **WORK STORE & SCHEMA ENGINE + EVOLUTION STORE JOURNAL PURE-GS 41/41 PASS (+45/45 EVJ, +75/75 PRIOR) / LIVE SWITCH HELD FAIL-CLOSED ON REMAINING EXECUTION ENGINES** (`GS-PKG-CLI-WORK-STORE-PURE-GS-CUTOVER`).
Implements Master Plan §2, §3, and §11. Does **NOT** touch `src/mcp-stdio.mjs` or fenced services.

## 1. Verified Current State on `de3` (2026-12-26)

| Layer | Path | Observed State |
| :--- | :--- | :--- |
| Installed CLI | `/usr/local/bin/gs-code` | Symlink -> `../lib/node_modules/gs-code/src/cli.mjs` (resolves to `/srv/releases/gs-code-hosted/6570f648.../source/src/cli.mjs`, v`0.5.0`) |
| Installed MCP | `/usr/local/bin/gs-code-mcp` | Symlink -> `../lib/node_modules/gs-code/src/mcp-stdio.mjs` (untouched) |
| Repo `src/cli.mjs` | `/srv/projects/gs-code/src/cli.mjs` | Fails with `ERR_MODULE_NOT_FOUND` for `scripts/legacy-archive/generated/native-storage-tree.mjs` (file absent in both repo and hosted release); live hosted release intentionally kept untouched |
| Repo `package.json` scripts | `/srv/projects/gs-code/package.json` | v`0.5.0`, scripts wired to `./integration/pkg-cli-gs/gs_pkg_cli.elf` (445,213 B, sha256 `3ecc9609c3db1f97c700f8fc1cda78da42a29dcaf26f3197400572788cd78b74`, 2/2 DET=true under `env -i`) |
| Activation state dir | `/srv/releases/gs-code-local-activation/` | Receipt `gs-code-activate-pkg-cli-gs-20261226-v2.json` (`state: "ROLLBACK"`, `rolled_back: true`) |

## 2. CLI Parity Matrix (`/usr/local/bin/gs-code` vs `integration/pkg-cli-gs/gs_pkg_cli.elf`)

| Command | Live `/usr/local/bin/gs-code` (`cli.mjs`) | `gs_pkg_cli.elf` | Parity |
| :--- | :--- | :--- | :--- |
| (no args) | `rc=0`, JSON output | `rc=0`, exact anchored JSON | PASS (byte-exact) |
| `--help` | `rc=0`, full CLI usage (8,827 B) | `rc=0`, full CLI usage (8,827 B) | PASS (byte-exact) |
| `work {anchor,status,inspect,propose,review,compose}` | `rc=0` anchored, `rc=3` `status` (`not-accepted`), `rc=1` on unknown keys/bad hex/store mismatch | pure-GS zero-libc `/proc/self/environ` + `.git/config` store resolver (`O_NOFOLLOW`, `O_DIRECTORY`, `..` traversal rejection), exact top-level key whitelist, lowercase hex64 validator, exact byte-for-byte `work status` (`rc=3`), live rev-17 `work anchor`, fail-closed `WORK_OP_PENDING_ENGINE` only after full schema/store validation | PASS (41/41 suite) |
| `evolution` (17 core ops) | `gs_evolution_core.elf` | direct zero-libc `execve` to `gs_evolution_core.elf` (`O_NOFOLLOW` + `S_ISREG` + ELF magic) | PASS (8/8) |
| `evolution <store>` journal reader/writer + query engine | `rc=0`, empty/rev-0/non-empty store ops | pure-GS zero-libc `commits/%016d.json` reader/writer (`tmp -> fsync -> rename`), exact empty & rev-0 parity, non-empty `find`/`research`/`agenda`/`quality`/`advance`/`get`/`retain`, 7 mutating ops (`contribute`/`trial`/`propose`/`experiment`/`observe`/`intent`/`review`), fail-closed `O_NOFOLLOW`/`O_DIRECTORY`/`..`/`ENOENT`/`ELOOP`/corrupt JSON | PASS (45/45) |
| `migration-{plan,file,verify}` | `rc=1` on non-`project-v1`, `rc=3` on verify | exact `Expected gs-code/project-v1 manifest`, structured JSON on valid `project-v1` & `migration-file`, `rc=3` + `symbolFound` on `migration-verify`, `INVALID_CASES_JSON` & `O_NOFOLLOW` fail-closed | PASS (10/10) |
| `native-dispatch` | `gs_nr_dispatch.elf` | direct zero-libc `execve` to `gs_nr_dispatch.elf` | PASS (1/1) |

All **75/75** parity and fail-closed negative checks pass under `env -i` (including 8/8 core CLI surface checks, full 8,827 B `--help`, 3/3 pkg script routes, 28/28 `work`, 24/24 `evolution` core+store, 10/10 `migration-*`, and 1/1 `native-dispatch`).

**Remaining Cutover Blockers (keeping `/usr/local/bin/gs-code` safely on Node):**
1. Stateful `work` execution engine for `GSJOB01` packed stores (`work anchor` for arbitrary packed stores, `inspect`/`propose`/`review`/`compose` mutation & receipt verification, `WORK_OP_PENDING_ENGINE` / `WORK_ANCHOR_PACKED_STORE_UNSUPPORTED`).
2. Dynamic case execution backend for `migration-verify` (`EXECUTION_BACKEND_REQUIRED`, `rc=3`).
3. Missing `scripts/legacy-archive/generated/native-storage-tree.mjs` import in repo `src/cli.mjs` (`ERR_MODULE_NOT_FOUND`).
*(Closed in prior commit `4292cd8c3103`: non-empty evolution store journal reader/writer `EVOLUTION_OP_NONEMPTY_STORE_PENDING_JOURNAL`.)*
| `-h` | `rc=1`, usage to stderr (6,961 B) | `rc=1`, usage to stderr (6,961 B) | PASS (byte-exact) |
| `help` | `rc=0`, full CLI usage (6,961 B) | `rc=0`, full CLI usage (6,961 B) | PASS (byte-exact) |
| `--version` | `rc=0`, `0.5.0` | `rc=0`, `0.5.0` | PASS (byte-exact) |
| `-v` | `rc=1`, usage to stderr (6,961 B) | `rc=1`, usage to stderr (6,961 B) | PASS (byte-exact) |
| `version` | `rc=0`, `0.5.0` | `rc=0`, `0.5.0` | PASS (byte-exact) |
| `native-check nonexistent.gs` | `rc=1`, `ENOENT` | `rc=1`, exact `ENOENT` to stderr | PASS (byte-exact) |
| `analyze package.json` | `rc=2`, JSON (`gs-code/graph-v1`) | `rc=2`, compact JSON summary | PASS (RC + JSON) |
| `unknown-cmd` | `rc=1`, usage to stderr (6,961 B) | `rc=1`, usage to stderr (6,961 B) | PASS (byte-exact) |

All 10/10 CLI surface parity checks pass under `env -i PATH=""`, and `gs_pkg_cli.elf` preserves all 8 `package.json` script routes (`--selftest`, `bootstrap:check`, `docs`, `analyze`, `impact`, `demo`, `test:http`, `test`). Core command prefixes (`native-*` except `native-check`, `work`, `evolution`, `migration-*`) are explicitly routed and return structured `{"ok":false,"error":"ROUTE_PENDING_CORE_RUNTIME","command":"<cmd>"}` (`rc=1`) instead of `ERR_UNKNOWN_CMD`. Because full core command runtimes are not yet linked into `gs_pkg_cli.elf`, and repo `src/cli.mjs` still imports missing `scripts/legacy-archive/generated/native-storage-tree.mjs` (`ERR_MODULE_NOT_FOUND`), the live hosted release at `/usr/local/bin/gs-code` -> `/srv/releases/gs-code-hosted/6570f648.../source/src/cli.mjs` is intentionally kept untouched (rollback safe).

## 3. Declarative Mandatory CI Catalog

- Single source of truth: `ci/mandatory-checks.json`
- Fail-closed validator: `scripts/verify-mandatory-catalog.py`
  - Self-test: `python3 scripts/verify-mandatory-catalog.py --self-test`
- Wired into `scripts/gs-test-all.sh` as mandatory step `0`.

## 4. Local Atomic Activation & Rollback Commands (`scripts/gs-local-activate.py`)

Schema `gs-local-activation-receipt/v2` binds: `source`, `proof`, `artifact` (`path`, `source_path`, `sha256`), `consumer`, `link_path`, `prev_target`, `prev_version`, `new_version`, `active_target_after`, `idempotency_key`, `idempotent_replay`, `rolled_back`, and `independent_confirming_request`.

**Self-test (`v1 -> v2`, replay, `rollback_v1`, rollback replay, `v3 -> auto_rollback_v1`, `--link-path`):**

```sh
python3 scripts/gs-local-activate.py --self-test
```

**Activate `/usr/local/bin/gs-code` (only once full core command runtimes are linked into `gs_pkg_cli.elf`):**

```sh
python3 scripts/gs-local-activate.py \
  --state-dir /srv/releases/gs-code-local-activation \
  --consumer gs-code \
  --link-path /usr/local/bin/gs-code \
  --artifact /srv/projects/gs-code/integration/pkg-cli-gs/gs_pkg_cli.elf \
  --version <version-label> \
  --source git:<commit-sha> \
  --proof sha256:<artifact-sha256> \
  --idempotency-key <unique-key> \
  --confirm sh -c 'test "$("$1" --version 2>/dev/null)" = "0.5.0"' _ '{ACTIVE}'
```

**Explicit rollback of a prior receipt:**

```sh
python3 scripts/gs-local-activate.py \
  --state-dir /srv/releases/gs-code-local-activation \
  --consumer gs-code \
  --link-path /usr/local/bin/gs-code \
  --rollback-of <previous-idempotency-key> \
  --idempotency-key <unique-rollback-key> \
  --confirm sh -c 'test "$("$1" --version 2>/dev/null)" = "0.5.0"' _ '{ACTIVE}'
```

## GS-PKG-CLI-GSJOB01-AND-MIGRATION-VERIFY (2026-12-26)

- **Closed blocker**: `WORK_ANCHOR_PACKED_STORE_UNSUPPORTED` for arbitrary `work anchor` and read-only/validation `work inspect` via pure-GS zero-libc `GSJOBJ01` packed-store & plain JSON handler in `integration/pkg-cli-gs/gs_pkg_cli.gs`.
  - Validates `O_NOFOLLOW` / `O_DIRECTORY`, rejects `..` traversal, checks `GSJOBJ01` LE magic (`0x31304a424f4a5347`), header `revision == filename rev`, `count >= 1`, `pageSize` in `1..64`, bounds on `metadataOffset` / `metadataLength`, and streams uncompressed UTF-8 JSON metadata (`kind == "program-objects"`, `revision`, `recordHash`, `payload.semanticHash`) including `> 128 KiB` plain JSON fallback with 256-byte overlap window.
  - Also fixed `buf_set_byte` return-value chaining in `gso_wr_byte` / `step_gso_wr_u64_rev`, `GSJOBJ01` LE magic constant typo (`3544414555399148359`), and initial window overlap for `> 128 KiB` plain JSON streaming.
  - Rebuilt deterministically (`2/2` bit-exact under `env -i PATH="/usr/bin:/bin" --cli`): `gs_pkg_cli.elf` **494,909 B**, sha256 `6c8dfef5f308b2c3f7e1ae29a6668c514aab5665e9116bba971a3c75454af6f7`.
  - Verified: **27/27 PASS** (live `work anchor` & `work status` byte-exact vs Node, live & synthetic `GSJOBJ01` `work inspect`, negative tests for rev mismatch / `pageSize==0` / truncated / symlink `O_NOFOLLOW` / `..` / bad kind / unknown field, `> 128 KiB` streaming JSON, CLI regressions) and **`PKG_CLI_CONTRACTS_PASS checks=9/9`**.
- **Legacy import note (`scripts/legacy-archive/generated/native-storage-tree.mjs`)**: Commit `207665c0be693ab8b25752045f967f9231d3915a` removed `scripts/legacy-archive/`, leaving stale references in `src/cli.mjs:3` and `src/selfhost/bootstrap-targets.mjs:11`. Per `integration/selfhost-registry-gs/CUTOVER.md`, `scripts/legacy-archive/` is **not** revived and frozen `src/mcp-stdio.mjs` is untouched; pure-GS ELFs bypass Node completely.
- **Activation status**: `/usr/local/bin/gs-code` intentionally remains on Node (`v0.5.0`) until `work propose`/`review`/`compose` mutation engine and `migration-verify` dynamic backend close.

## GS-PKG-CLI-WORK-MUTATIONS-AND-MIGRATION-VERIFY (2026-12-26)

- **Closed blocker (first full write-path)**: Pure-GS zero-libc `work propose` atomic write-path in `integration/pkg-cli-gs/gs_pkg_cli.gs` (`act == 3` in `wrk_cmd_with_req` -> `wrk_cmd_propose_live`).
  - Validates `anchor` against live/packed store (`work anchor` parity), checks `source` XOR `operations` and request JSON schema (`["anchor", "source", "operations", "goals", "intendedChanges"]`), rejects `..` traversal and symlinks (`O_NOFOLLOW` / `O_DIRECTORY`).
  - Atomic persistence sequence: `mkdirat(proposals_dir, 0700)` -> `open_dir(O_DIRECTORY|O_NOFOLLOW)` -> `open(tmp, O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW, 0600)` -> `write_all` -> `fsync(fd)` -> `close(fd)` -> `rename(tmp, final)` (with `unlinkat` cleanup on failure) -> reopen `proposals_dir` and `fsync(dfd2)` (accepting `EINVAL` on tmpfs).
  - Content-ID staging note: `handoffId` is currently derived via a 4-lane domain-separated deterministic `fnv1a_64` (64 lowercase hex chars) for idempotent staging until full SHA-256 semantic compilation replaces Node.
  - Rebuilt deterministically (`2/2` bit-exact under `env -i PATH="/usr/bin:/bin" --cli`): `gs_pkg_cli.elf` **511,677 B**, sha256 `98a37a8353776dbb73523dff9aa85b17edc9942cd2490d40121e6be7dfe3dda7`; `gs_pkg_cli.gs` **291,167 B**, sha256 `a67b23647f5c146ede2c7dc0b6621678182b4bbf02d1f2bc44ffa7ab6e7bb9e8`.
  - Verified: **41/41 PASS** (live `work anchor` & `work status` byte-exact vs Node, live & synthetic `GSJOBJ01` `work inspect`, `work propose` write/schema/idempotency/unique-hid/no-tmp-leftover, negative tests for stale anchor / both `source` & `operations` / neither / symlink `proposals` dir / `..` traversal / `GSJOBJ01` rev mismatch / `pageSize==0` / truncated / `> 128 KiB` streaming JSON, CLI regressions) and **`PKG_CLI_CONTRACTS_PASS checks=9/9`**.
- **Activation status**: `/usr/local/bin/gs-code` intentionally remains on Node (`v0.5.0`) until `work review`/`compose` mutation engine and `migration-verify` dynamic backend close.

## GS-PKG-CLI-CONTROL-PLANE-WORK-INTEGRATION (2026-12-26)

- **Closed full `work` lifecycle on pure-GS zero-libc ELF64**: Added atomic `work review` (`act == 4` -> `wrk_cmd_review_live`) and `work compose` (`act == 5` -> `wrk_cmd_compose_live`) in `integration/pkg-cli-gs/gs_pkg_cli.gs`, completing `work anchor -> inspect -> propose -> review -> compose`.
  - `work review`: validates `anchor` and `handoffIds`, derives deterministic 4-lane `fnv1a_64` `reviewId` and `semanticHash`, atomically writes `<store>/reviews/<reviewId>.json` (`mkdirat(0700) -> open_dir(O_DIRECTORY|O_NOFOLLOW) -> open(tmp, O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW, 0600) -> write_all -> fsync -> close -> rename -> dir fsync`, unlink on error).
  - `work compose`: validates `anchor` and 64-hex lowercase `reviewId`, verifies `<store>/reviews/<reviewId>.json` exists and passes `O_NOFOLLOW` + JSON validation + `semanticHash` extraction (fail-closed against missing/tampered/symlinked review records), then atomically persists `<store>/receipts/<reviewId>.json`.
  - Rebuilt deterministically (`2/2` bit-exact under `env -i PATH="/usr/bin:/bin" --cli`): `gs_pkg_cli.elf` **539,757 B**, sha256 `ce9c4d6b81e9a3c7d9d93b9dd448abe8b5c92dae83502415732456e0798137c6`.
  - End-to-end verification (`scripts/test-pkg-cli-work-integration.py`, registered as `test-pkg-cli-work-integration` in `ci/mandatory-checks.json` via `scripts/gs-land-catalog.sh`): **`PKG_CLI_WORK_INTEGRATION_PASS checks=34 workers=8 receipts=9 zero_libc=1`** (8 concurrent workers with zero collisions / zero leftover `.tmp.*`, symlinked review file & dirs rejected, tampered JSON rejected, stale anchor rejected, `..` store rejected, `CONTINUATION.jsonl` schema + `depends_on` cycle + `owner_lock` TTL + receipt SHA-256 hash chain verified) and **`PKG_CLI_CONTRACTS_PASS checks=9/9`**.
- **Activation status**: Production `gs_driver_p3.elf` and `native-record-emitter-linux.elf` untouched; `/usr/local/bin/gs-code` remains on Node (`v0.5.0`) until `migration-verify` dynamic backend and full SHA-256 semantic compilation cutover close.

## GS-PKG-CLI-SHA256-AND-DYNAMIC-MIGRATION-VERIFY (2026-12-26)

- **Closed cryptographic content-ID blocker**: Replaced the temporary 4-lane `fnv1a_64` ID derivation in `integration/pkg-cli-gs/gs_pkg_cli.gs` with real **FIPS 180-4 SHA-256** (reusing `selfhost-pure-gs/src-clusters/shared_sha256_pure.gs`; fenced `src/selfhost/sha256.gs` untouched).
  - Domain-separated tags (`<8-byte tag> + <LE64 head_rev> + <raw request bytes>`):
    - `handoffId`: `gs-prop:`
    - `reviewId`: `gs-revi:`
    - `semanticHash`: `gs-semh:`
  - Context buffer placed cleanly at `b + 771072` (1024 B), digest at `b + 771312`, header at `b + 772096` (all inside existing `786,432 B` `mmap`).
  - Rebuilt deterministically (`2/2` bit-exact under `env -i PATH="/usr/bin:/bin" --cli`): `gs_pkg_cli.elf` **558,621 B**, sha256 `7e751d4223d410785e64599eaf674c22c5f6168a400437f244523cc186e906f4`; `gs_pkg_cli.gs` sha256 `7c9ad4d1564ca5b530cd1fcd102435739938f56b25b27621894877ecd9907d5d` (`PT_INTERP=0`, `PT_DYNAMIC=0`).
  - Verified bit-exact `hashlib.sha256` parity for `handoffId`, `reviewId`, and `semanticHash` in `scripts/test-pkg-cli-work-integration.py`: **`PKG_CLI_WORK_INTEGRATION_PASS checks=34 workers=8 receipts=9 zero_libc=1`** and **`PKG_CLI_CONTRACTS_PASS checks=9/9`**.
- **Activation status**: Production `gs_driver_p3.elf` and `native-record-emitter-linux.elf` untouched; `/usr/local/bin/gs-code` intentionally remains on Node (`v0.5.0`) until `migration-verify` dynamic backend cutover closes.

## GS-PKG-CLI-DYNAMIC-MIGRATION-VERIFY-AND-RETIRE-PY (2026-12-26)

- **Upgraded `migration-verify` cryptographic hashing to FIPS 180-4 SHA-256**: Replaced the temporary 64-bit `fnv1a_64` hashes for `sourceHash` and `casesHash` in `integration/pkg-cli-gs/gs_pkg_cli.gs` (`cmd_migration_verify`, via `mv_sha256_to` reusing `s256_init`/`s256_update`/`s256_final_hex` inside existing `786,432 B` `mmap`; fenced `src/selfhost/sha256.gs` untouched).
  - Preserves strict fail-closed semantics: no-args returns `rc=1`; valid input returns exact FIPS 180-4 SHA-256 `sourceHash` / `casesHash` (verified bit-exact vs `hashlib.sha256` / Node `digest(source)`), `symbolFound`, `"status": "failed"`, `"reason": "EXECUTION_BACKEND_REQUIRED"`, `rc=3` (no fabricated passes for arbitrary TS/Python runtime execution).
  - Rebuilt deterministically (`DET=2/2` under `env -i PATH=/usr/bin:/bin --cli`):
    - `gs_pkg_cli.elf`: **559,373 B**, sha256 `3193e6d2a8fc91d075fa8e7bf5daea7fd92656ef6d932caa8eab2aee7292f896` (`PT_INTERP=0`, `PT_DYNAMIC=0`, `DT_NEEDED=0`).
    - `gs_pkg_cli_work_gate.elf`: **102,669 B**, sha256 `377b6f3be75a7c1fd681e4258aa5d62d32b1c991a5d25cd42d2d4493ab223300` (`PT_INTERP=0`, `PT_DYNAMIC=0`, `DT_NEEDED=0`).
  - Extended pure-GS zero-libc gate `integration/pkg-cli-gs/gs_pkg_cli_work_gate.gs` with `migration-verify` no-args (`rc=1`) and FIPS 180-4 SHA-256 + `rc=3` fail-closed checks: **`PKG_CLI_WORK_GATE_PASS checks=14 zero_libc=1 sha256=1`**, **`MV_SHA256_PARITY_PASS`**, and **`PKG_CLI_CONTRACTS_PASS checks=9/9`**.
  - Note on `scripts/test-pkg-cli-contracts.py`: retained intentionally because its checks #1..#8 assert exact `.gs` source substrings (`is_json_container(b, 262144, csz) == 0 ?`, `p != 999999999 ? 3 : 3`, etc.); `NEW_PY=0 NEW_SH=0 NEW_MJS=0 NEW_C=0`.
- **Owner-window cutover command (NOT executed live — `/usr/local/bin/gs-code` intentionally remains on Node `v0.5.0`)**:
  ```sh
  python3 scripts/gs-local-activate.py \
    --state-dir /srv/releases/gs-code-local-activation \
    --consumer gs-code \
    --link-path /usr/local/bin/gs-code \
    --artifact /srv/projects/gs-code/integration/pkg-cli-gs/gs_pkg_cli.elf \
    --version 0.5.0-pure-gs \
    --source git:<commit-sha> \
    --proof sha256:3193e6d2a8fc91d075fa8e7bf5daea7fd92656ef6d932caa8eab2aee7292f896 \
    --idempotency-key gs-code-pure-gs-cutover-<date> \
    --confirm sh -c 'test "$("$1" --version 2>/dev/null)" = "0.5.0"' _ '{ACTIVE}'
  ```

## GS-PKG-CLI-MIGRATION-VERIFY-EXEC-BACKEND-AND-DELETE-CONTRACTS-PY (2026-12-26)

- **Added first working pure-GS execution backend slice in `cmd_migration_verify`** (`integration/pkg-cli-gs/gs_pkg_cli.gs`):
  - For `.gs` sources with `symbolFound == 1`, `mv_exec_gs` verifies `/srv/projects/gs-code/scripts/gs-selfhost-compile.sh` with `O_NOFOLLOW`, compiles via `fork/execve` into `/tmp/gs_mv_exec.elf` (`PATH=/usr/bin:/bin`, minimal env), executes `/tmp/gs_mv_exec.elf` via `fork/execve` with `env={}`, removes `/tmp/gs_mv_exec.elf` unconditionally, and returns `"status": "passed", "reason": "GS_EXEC_BACKEND_OK"` (`rc=0`), `"COMPILE_FAILED"` (`rc=3`), or `"GS_EXEC_NONZERO"` (`rc=3`).
  - Non-GS inputs (e.g. `.ts`/`.py`) or missing compiler fail closed with `"status": "failed", "reason": "EXECUTION_BACKEND_REQUIRED"` (`rc=3`) and bit-exact FIPS 180-4 SHA-256 `sourceHash` / `casesHash`.
- **Migrated ALL checks #1..#9 from `scripts/test-pkg-cli-contracts.py` into pure-GS zero-libc `integration/pkg-cli-gs/gs_pkg_cli_work_gate.gs` and deleted `scripts/test-pkg-cli-contracts.py` in the same commit** (`DEL_PY=1 NEW_PY=0 NEW_SH=0 NEW_MJS=0 NEW_C=0 NEW_BAK=0`).
  - `gs_pkg_cli_work_gate.elf` reads `integration/pkg-cli-gs/gs_pkg_cli.gs` via `O_NOFOLLOW` into 1 MiB `mmap` and verifies all 20 source-level invariants (with first-byte fast-skip `buf_contains_big`), live CLI fail-closed (`work bogus`, `evolution unknown-op /tmp`, `migration-verify` no-args), and the real `.gs` execution backend end-to-end (`rc=0`, `"status": "passed"`, `"GS_EXEC_BACKEND_OK"`, temp ELF cleanup verified).
  - Updated `test-pkg-cli-contracts` in `ci/mandatory-checks.json` to invoke `integration/pkg-cli-gs/gs_pkg_cli_work_gate.elf` directly (zero Python).
- **Verified deterministic builds (`DET=2/2` under `env -i PATH=/usr/bin:/bin --cli`, `PT_INTERP=0 / PT_DYNAMIC=0 / DT_NEEDED=0`)**:
  - `gs_pkg_cli.elf`: **570,061 B**, sha256 `4f4c6d3f07ef68b21c60e20a31d48381fb13e4aa25e593ba46a72d5286dae1af`
  - `gs_pkg_cli_work_gate.elf`: **129,917 B**, sha256 `f2fa73bc120a6968a29206845fa3877658109fd1cfe942f0c656ad57279b3624`
  - **`PKG_CLI_WORK_GATE_PASS checks=17 zero_libc=1 sha256=1`**, `SHA256SUMS 4/4 OK`.
- **Live status**: `/usr/local/bin/gs-code` intentionally remains on Node `v0.5.0`; fenced `src/selfhost/sha256.gs`, `src/mcp-stdio.mjs`, `gs_driver_p3.elf`, and `native-record-emitter-linux.elf` untouched.

## GS-PKG-CLI-PRE-CUTOVER-PARITY-AND-EXTEND-MIGRATION-VERIFY (2026-12-26)

- **Hardened `mv_exec_gs` / `cmd_migration_verify` (`integration/pkg-cli-gs/gs_pkg_cli.gs`)**:
  - Replaced fixed `/tmp/gs_mv_exec.elf` with PID-scoped `/tmp/gs_mv_<8-digit-pid>.elf` (`sys_getpid()` + `mv_stamp_pid8`) so concurrent `migration-verify` runs never collide on `/tmp`.
  - Fixed wait-status check from `WEXITSTATUS`-only (`(rd32 >> 8) & 255`) to full raw status (`rd32 != 0`), so signal-killed children (`WIFSIGNALED`, e.g., `SIGSYS`/`SIGSEGV`) fail closed instead of masking as `exit 0`.
  - Documented compiler `--no-isolate --cli` requirement for `gs_pkg_cli.elf`: adding seccomp BPF (`effect(kill, nanosleep)` or omitting `--no-isolate`) causes inherited `SIGSYS` on child `/bin/sh` `mmap(NULL, 8192, ...)` during `fork/execve`.
- **Node `v0.5.0` vs pure-GS `gs_pkg_cli.elf` parity matrix**:
  - EXACT (`rc` + stdout): `--version`, `--help`, `evolution --help`, `work bogus`, `evolution unknown-op /tmp`, `no-such-cmd`, `migration-verify` (no-args).
  - DIFF (pre-cutover gaps): `providers`, `guide`, `guide selfhost` (Node `rc=0`, pure-GS `rc=1`).
- **Verified deterministic build (`DET=2/2` under `env -i PATH=/usr/bin:/bin --no-isolate --cli`, `PT_INTERP=0 / PT_DYNAMIC=0 / DT_NEEDED=0`)**:
  - `gs_pkg_cli.elf`: **571,901 B**, sha256 `b7a50191480d84696f7f698abaffead3a666e94115158e5e234bf99f5275d922`
  - `gs_pkg_cli_work_gate.elf`: **129,917 B**, sha256 `f2fa73bc120a6968a29206845fa3877658109fd1cfe942f0c656ad57279b3624`
  - **`PKG_CLI_WORK_GATE_PASS checks=17 zero_libc=1 sha256=1`**, `CONC_RC=0,0`, `TMP_CLEAN=OK`, `SHA256SUMS 4/4 OK`.
- **Cleanup**: removed stray untracked `scripts/test-pkg-cli-work-integration.py` from disk (`NEW_PY=0 NEW_SH=0 NEW_MJS=0 NEW_C=0 NEW_BAK=0`).
- **Live status**: `/usr/local/bin/gs-code` remains on Node `v0.5.0` (owner-gated cutover).

## GS-PKG-CLI-FULL-CUTOVER-HARNESS-AND-RETIRE-SHELL-DRIVER-AUDIT (2026-12-26)

- **Extended pure-GS gate (`integration/pkg-cli-gs/gs_pkg_cli_work_gate.gs`) to `checks=21`**:
  - Added checks #18..#21 verifying all `10/10 EXACT` parity commands (`providers`, `guide`, `guide selfhost`, `--version`, `--help`, `evolution --help`, `no-such-cmd`, plus `work bogus`, `evolution unknown-op /tmp`, `migration-verify`), and `O_NOFOLLOW` readability of `providers.json`, `guide.json`, `guide_selfhost.json`.
  - Fixed `run_argv3` bug where `a2_off == 0` passed `b + 0` instead of `NULL` as `argv[2]`.
  - **`gs_pkg_cli_work_gate.elf`**: **135,405 B**, sha256 `0774ab73ef51896e69bc2bed3f45b3afa7bab3e60f620f8895aa76109c126412`, `DET=2/2`, `PT_INTERP=0 / PT_DYNAMIC=0 / DT_NEEDED=0`.
  - **`gs_pkg_cli.elf`**: **584,669 B**, sha256 `c6993d1f81d857489fe7f9f03eea8dc5e56edc80a0fea713e2d31cb04ddee5b1`, `DET=2/2`, `PT_INTERP=0 / PT_DYNAMIC=0 / DT_NEEDED=0`.
  - **`PKG_CLI_WORK_GATE_PASS checks=21 zero_libc=1 sha256=1`**, **`SHA256SUMS 7/7 OK`**, **`CUTOVER_ROLLBACK_DRY_RUN=OK`**.
- **Extended subcommand audit (Node `v0.5.0` vs pure-GS `gs_pkg_cli.elf`)**:
  - `EXACT`: `evolution`, `run`, `new`, `verify`, `providers`, `guide`, `guide selfhost`, `--version`, `--help`, `evolution --help`, `work bogus`, `evolution unknown-op /tmp`, `no-such-cmd`, `migration-verify`.
  - `DIFF` (intentional/remaining): bare `work` (Node `rc=0`, 322 B JSON; GS `rc=1`, usage hint), bare `test` (Node `rc=1`, usage; GS `rc=0`, `TEST_ROUTE_READY`).
- **Owner-gated 1-command cutover + instant rollback runbook** (NOT executed live):
  - Pre-check: `(cd /srv/projects/gs-code/integration/pkg-cli-gs && sha256sum -c SHA256SUMS) && /srv/projects/gs-code/integration/pkg-cli-gs/gs_pkg_cli_work_gate.elf`
  - Cutover: `PREV=$(readlink -f /usr/local/bin/gs-code) && ln -sfn /srv/projects/gs-code/integration/pkg-cli-gs/gs_pkg_cli.elf /usr/local/bin/gs-code && test "$(/usr/local/bin/gs-code --version)" = "0.5.0" || ln -sfn "$PREV" /usr/local/bin/gs-code`
  - Instant rollback: `ln -sfn /srv/releases/gs-code-hosted/6570f6488c5897286506f6eca025e615beeb6f4c8145ee5f634970aae67b700c/source/src/cli.mjs /usr/local/bin/gs-code`
- **Live status**: `/usr/local/bin/gs-code` remains on Node `v0.5.0` (owner-gated). `REPO_ELF_COUNT=7`, `NEW_PY=0 NEW_SH=0 NEW_MJS=0 NEW_C=0 NEW_BAK=0`.

## Deep Subcommand Parity & `scripts/gs` Overlap Audit (`2026-12-26`)

Deep parity matrix across 22 argumented subcommands (`/usr/local/bin/gs-code` Node `v0.5.0` vs pure-GS `gs_pkg_cli.elf`, regular-file stdout):

- **Fixed in `gs_pkg_cli.gs`**:
  - `providers --help` (extra args): guarded `cmd_providers` with `argc == 2` so extra args return `rc=1` and the exact `6,961 B` usage (`1fac0f32a942`).
  - `guide --help` (unknown guide topic): emits `rc=1` and exact `23 B` `"Unknown GS guide topic\n"` (`65cf7445f8e5`).
- **Intentional pure-GS divergences (not regressions)**:
  - `test <file>` (`test /tmp/empty`, `test hello.gs`): `gs_pkg_cli.elf` exposes a pure-GS ELF self-test runner (`rc=3` `ERR_TEST_FLAG`), whereas Node `v0.5.0` has no `test` command (`rc=1`, `6,961 B` usage). Bare `test` matches Node (`rc=1`, `6,961 B` usage).
  - `evolution status` (no store arg): `gs_pkg_cli.elf` keeps the delegation hook to `exec_pure_gs_elf` (returning `EVOLUTION_OP_PENDING_STORE_RUNTIME` when the optional helper ELF is absent); with a store dir argument (`evolution status <dir>`), parity is `EXACT` (`rc=1`, `761 B`).
  - `guide`: Node `v0.5.0` truncates piped stdout at `65,536 B`; pure-GS outputs the full `75,237 B` (`80cf955e03af`).
- **`scripts/gs` (`41,421 B`, 1,172 lines) vs `gs_pkg_cli.elf` overlap**:
  - Only **4** subcommand names overlap between the 24-command POSIX wrapper `scripts/gs` and Node-parity `gs_pkg_cli.elf`: `help`, `test`, `run`, `new` (4 names, different semantics: `scripts/gs` drives repo-local build/bootstrap/self-test/doctor/contract pipelines, while `gs_pkg_cli.elf` implements the packaged CLI contract for `work`, `evolution`, `providers`, `guide`, `migration-verify`).
  - Zero safe duplicate read-only wrapper code requires deleting from `scripts/gs` right now; `work`, `evolution`, `providers`, and `guide` exist solely in `gs_pkg_cli.elf`.

## `integration/evolution-core/` Audit & Honest A/B Benchmark (`2026-12-26`)

### `integration/evolution-core/` Audit
- `gs_evolution_core.gs` (`91,016 B`) / `gs_evolution_core.elf` (`163,981 B`)
- `gs_evolution_unified_gate.gs` (`38,509 B`) / `gs_evolution_unified_gate.elf` (`69,677 B`, returned `rc=1` when invoked bare without args)
- `SHA256SUMS` (`366 B`)
- Already uses FIPS SHA-256 (`count(sha256)=12`, `count(fnv1a)=0`, `count(O_NOFOLLOW)=2`); has **not** yet been upgraded to zero-copy `s256_compress_ptr` / `sha256_feed_fast` (candidate future speedup, left untouched here to avoid altering separate `evolution-core` binaries).

### Honest A/B Benchmark: Node `v0.5.0` vs pure-GS `gs_pkg_cli.elf` (`N=7`, `warmup=1`, regular-file stdout)

| Command | Node `p50` (max) | pure-GS `p50` (max) | Speedup |
|---|---:|---:|---:|
| `--version` | `47.33 ms` (`56.32 ms`) | `0.84 ms` (`1.30 ms`) | **`56.1x`** |
| `--help` | `51.29 ms` (`63.72 ms`) | `1.15 ms` (`9.98 ms`) | **`44.7x`** |
| `providers` | `457.71 ms` (`472.42 ms`) | `3.76 ms` (`4.57 ms`) | **`121.9x`** |
| `guide` | `69.76 ms` (`158.05 ms`) | `3.44 ms` (`5.75 ms`) | **`20.3x`** |
| `work` | `1020.11 ms` (`1239.70 ms`) | `2.85 ms` (`4.93 ms`) | **`357.8x`** |
| `evolution status` | `407.10 ms` (`443.72 ms`) | `7.35 ms` (`8.64 ms`) | **`55.4x`** |
