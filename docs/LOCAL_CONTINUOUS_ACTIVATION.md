# Local Continuous Evolution Activation Path

Status: **ACTIVATION ENGINE WIRED / LIVE SWITCH HELD FAIL-CLOSED ON CLI PARITY** (`GS-MASTER-LOCAL-GS-CODE-ACTIVATION`).
Implements Master Plan §2, §3, and §11. Does **NOT** touch `src/mcp-stdio.mjs` or fenced services.

## 1. Verified Current State on `de3` (2026-12-26)

| Layer | Path | Observed State |
| :--- | :--- | :--- |
| Installed CLI | `/usr/local/bin/gs-code` | Symlink -> `../lib/node_modules/gs-code/src/cli.mjs` (resolves to `/srv/releases/gs-code-hosted/6570f648.../source/src/cli.mjs`, v`0.5.0`) |
| Installed MCP | `/usr/local/bin/gs-code-mcp` | Symlink -> `../lib/node_modules/gs-code/src/mcp-stdio.mjs` (untouched) |
| Repo `src/cli.mjs` | `/srv/projects/gs-code/src/cli.mjs` | Fails with `ERR_MODULE_NOT_FOUND` for `scripts/legacy-archive/generated/native-storage-tree.mjs` |
| Repo `package.json` scripts | `/srv/projects/gs-code/package.json` | v`0.5.0`, scripts wired to `./integration/pkg-cli-gs/gs_pkg_cli.elf` (101,357 B, sha256 `72210f34df3dbc9c689af0dd53d2b12e48d3cc674ccf31995c295cb713a1d138`) |
| Activation state dir | `/srv/releases/gs-code-local-activation/` | Receipt `gs-code-activate-pkg-cli-gs-20261226-v2.json` (`state: "ROLLBACK"`, `rolled_back: true`) |

## 2. CLI Parity Matrix (`/usr/local/bin/gs-code` vs `integration/pkg-cli-gs/gs_pkg_cli.elf`)

| Command | Live `/usr/local/bin/gs-code` (`cli.mjs`) | `gs_pkg_cli.elf` | Parity |
| :--- | :--- | :--- | :--- |
| (no args) | `rc=0`, JSON output | `rc=2`, `USAGE: --list \| --selftest \| ...` | FAIL |
| `--help` | `rc=0`, full CLI usage (100+ commands) | `rc=0`, 8 pkg-script routes summary | RC only / semantic mismatch |
| `-h` | `rc=1`, usage to stderr | `rc=3`, `ERR_UNKNOWN_CMD` | FAIL |
| `help` | `rc=0`, full CLI usage | `rc=0`, 8 pkg-script routes summary | RC only / semantic mismatch |
| `--version` | `rc=0`, `0.5.0` | `rc=3`, `ERR_UNKNOWN_CMD` | FAIL |
| `-v` | `rc=1`, usage to stderr | `rc=3`, `ERR_UNKNOWN_CMD` | FAIL |
| `version` | `rc=0`, `0.5.0` | `rc=3`, `ERR_UNKNOWN_CMD` | FAIL |
| `native-check nonexistent.gs` | `rc=1`, `ENOENT` | `rc=3`, `ERR_UNKNOWN_CMD` | FAIL |
| `analyze package.json` | `rc=2`, JSON | `rc=0`, `{"ok":true,"command":"analyze",...}` | FAIL |
| `unknown-cmd` | `rc=1`, usage to stderr | `rc=3`, `ERR_UNKNOWN_CMD` | FAIL |

Because `gs_pkg_cli.elf` only implements 8 `package.json` script routes (missing `--version`/`version`, `native-*`, `work`, `evolution`, `migration-*`, and `analyze` exit code parity), switching `/usr/local/bin/gs-code` to `gs_pkg_cli.elf` triggers automatic fail-closed rollback during the independent confirming request (`--version` = `0.5.0`).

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

**Activate `/usr/local/bin/gs-code` (atomic symlink switch + independent confirming request + auto-rollback on failure):**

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
