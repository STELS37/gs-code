# Local Continuous Evolution Activation Path

Status: **CLI + STATEFUL PARITY 75/75 PASS / LIVE SWITCH HELD FAIL-CLOSED ON REMAINING JOURNAL & EXECUTION ENGINES** (`GS-MASTER-PKG-CLI-STATEFUL-WORK-MIGRATION`).
Implements Master Plan §2, §3, and §11. Does **NOT** touch `src/mcp-stdio.mjs` or fenced services.

## 1. Verified Current State on `de3` (2026-12-26)

| Layer | Path | Observed State |
| :--- | :--- | :--- |
| Installed CLI | `/usr/local/bin/gs-code` | Symlink -> `../lib/node_modules/gs-code/src/cli.mjs` (resolves to `/srv/releases/gs-code-hosted/6570f648.../source/src/cli.mjs`, v`0.5.0`) |
| Installed MCP | `/usr/local/bin/gs-code-mcp` | Symlink -> `../lib/node_modules/gs-code/src/mcp-stdio.mjs` (untouched) |
| Repo `src/cli.mjs` | `/srv/projects/gs-code/src/cli.mjs` | Fails with `ERR_MODULE_NOT_FOUND` for `scripts/legacy-archive/generated/native-storage-tree.mjs` (file absent in both repo and hosted release); live hosted release intentionally kept untouched |
| Repo `package.json` scripts | `/srv/projects/gs-code/package.json` | v`0.5.0`, scripts wired to `./integration/pkg-cli-gs/gs_pkg_cli.elf` (328,333 B, sha256 `80f216a2178794b34e7fd46a20ca1d34aae048994f632eb396d8cd51de65576a`, 2/2 DET=true under `env -i`) |
| Activation state dir | `/srv/releases/gs-code-local-activation/` | Receipt `gs-code-activate-pkg-cli-gs-20261226-v2.json` (`state: "ROLLBACK"`, `rolled_back: true`) |

## 2. CLI Parity Matrix (`/usr/local/bin/gs-code` vs `integration/pkg-cli-gs/gs_pkg_cli.elf`)

| Command | Live `/usr/local/bin/gs-code` (`cli.mjs`) | `gs_pkg_cli.elf` | Parity |
| :--- | :--- | :--- | :--- |
| (no args) | `rc=0`, JSON output | `rc=0`, exact anchored JSON | PASS (byte-exact) |
| `--help` | `rc=0`, full CLI usage (8,827 B) | `rc=0`, full CLI usage (8,827 B) | PASS (byte-exact) |
| `work {status,inspect,propose,review,compose}` | `rc=1` usage/unknown-fields error | `rc=1` exact error, `O_NOFOLLOW`, `validate_json_object`, fail-closed `WORK_OP_PENDING_ENGINE` on schema requests | PASS (28/28) |
| `evolution` (17 core ops) | `gs_evolution_core.elf` | direct zero-libc `execve` to `gs_evolution_core.elf` (`O_NOFOLLOW` + `S_ISREG` + ELF magic) | PASS (8/8) |
| `evolution <store> {find,research,agenda,quality,advance}` | `rc=0`, exact JSON on empty store | `rc=0`, byte-exact empty-store JSON (`getdents64`); fail-closed `EVOLUTION_OP_NONEMPTY_STORE_PENDING_JOURNAL` on non-empty store; exact 761 B usage on bad op/arity | PASS (16/16) |
| `migration-{plan,file,verify}` | `rc=1` on non-`project-v1`, `rc=3` on verify | exact `Expected gs-code/project-v1 manifest`, structured JSON on valid `project-v1` & `migration-file`, `rc=3` + `symbolFound` on `migration-verify`, `INVALID_CASES_JSON` & `O_NOFOLLOW` fail-closed | PASS (10/10) |
| `native-dispatch` | `gs_nr_dispatch.elf` | direct zero-libc `execve` to `gs_nr_dispatch.elf` | PASS (1/1) |

All **75/75** parity and fail-closed negative checks pass under `env -i` (including 8/8 core CLI surface checks, full 8,827 B `--help`, 3/3 pkg script routes, 28/28 `work`, 24/24 `evolution` core+store, 10/10 `migration-*`, and 1/1 `native-dispatch`).

**Remaining Cutover Blockers (keeping `/usr/local/bin/gs-code` safely on Node):**
1. Non-empty evolution store journal reader/writer (`EVOLUTION_OP_NONEMPTY_STORE_PENDING_JOURNAL` / `EVOLUTION_OP_PENDING_STORE_RUNTIME`).
2. Stateful `work` execution engine for schema-valid `gs-code/work-v1` requests (`WORK_OP_PENDING_ENGINE`).
3. Dynamic case execution backend for `migration-verify` (`EXECUTION_BACKEND_REQUIRED`, `rc=3`).
4. Missing `scripts/legacy-archive/generated/native-storage-tree.mjs` import in repo `src/cli.mjs` (`ERR_MODULE_NOT_FOUND`).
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
