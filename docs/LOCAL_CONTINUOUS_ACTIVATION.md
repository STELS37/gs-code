# Local Continuous Evolution Activation Path

Status: **CLI SURFACE PARITY 10/10 PASS / LIVE SWITCH HELD FAIL-CLOSED ON CORE COMMAND RUNTIMES** (`GS-MASTER-PKG-CLI-PARITY-EXTENSION`).
Implements Master Plan §2, §3, and §11. Does **NOT** touch `src/mcp-stdio.mjs` or fenced services.

## 1. Verified Current State on `de3` (2026-12-26)

| Layer | Path | Observed State |
| :--- | :--- | :--- |
| Installed CLI | `/usr/local/bin/gs-code` | Symlink -> `../lib/node_modules/gs-code/src/cli.mjs` (resolves to `/srv/releases/gs-code-hosted/6570f648.../source/src/cli.mjs`, v`0.5.0`) |
| Installed MCP | `/usr/local/bin/gs-code-mcp` | Symlink -> `../lib/node_modules/gs-code/src/mcp-stdio.mjs` (untouched) |
| Repo `src/cli.mjs` | `/srv/projects/gs-code/src/cli.mjs` | Fails with `ERR_MODULE_NOT_FOUND` for `scripts/legacy-archive/generated/native-storage-tree.mjs` (file absent in both repo and hosted release); live hosted release intentionally kept untouched |
| Repo `package.json` scripts | `/srv/projects/gs-code/package.json` | v`0.5.0`, scripts wired to `./integration/pkg-cli-gs/gs_pkg_cli.elf` (200,285 B, sha256 `0a31773949fc2d313ee8ae0778810c730f40b19d4dafe7374e1bb0e14b6a6ca0`, DET=true) |
| Activation state dir | `/srv/releases/gs-code-local-activation/` | Receipt `gs-code-activate-pkg-cli-gs-20261226-v2.json` (`state: "ROLLBACK"`, `rolled_back: true`) |

## 2. CLI Parity Matrix (`/usr/local/bin/gs-code` vs `integration/pkg-cli-gs/gs_pkg_cli.elf`)

| Command | Live `/usr/local/bin/gs-code` (`cli.mjs`) | `gs_pkg_cli.elf` | Parity |
| :--- | :--- | :--- | :--- |
| (no args) | `rc=0`, JSON output | `rc=0`, exact anchored JSON | PASS (byte-exact) |
| `--help` | `rc=0`, full CLI usage (6,961 B) | `rc=0`, full CLI usage (6,961 B) | PASS (byte-exact) |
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
