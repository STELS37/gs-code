# GS Control-Plane Guide

`scripts/gs` exposes the Pillar 1 control-plane commands backed by `scripts/gs-impact-engine.py`. Every command below was verified live against `de3:/srv/projects/gs-code` (`graph_hash`: `4bd8ae2bf9e574d754c74d4c4e04ada1da476b440d2a3b97c6e043358c38c11b`, 362 `.gs` files, 3,234 symbols).

## Commands

| Command | Purpose | Key Flags |
| --- | --- | --- |
| `scripts/gs graph` | Build/summarize deterministic `.gs` symbol & dependency graph | `--json`, `--file <rel.gs>`, `--corpus <path>`, `--store <path>`, `--cache-dir <dir>`, `--no-cache` |
| `scripts/gs query --semantic <symbol>` | Lookup symbol definitions, direct callers, and direct callees | `--json`, `--corpus`, `--store`, `--cache-dir`, `--no-cache` |
| `scripts/gs impact --semantic <symbol>` | Compute transitive blast radius, mutation domains, checks, and invariants | `--max-depth N`, `--json`, `--corpus`, `--store`, `--cache-dir`, `--no-cache` |
| `scripts/gs verify` | Run or dry-run minimal catalog & mutation checks for changed files or symbols | `--changed-files <f...>`, `--diff <rev>`, `--symbol <sym>`, `--domain <d>`, `--dry-run`, `--discovery`, `--json` |
| `scripts/gs build --target <target>` | Validate pre-build capability contract (`gs.projects.jsonl`) and route to `scripts/gs-target-emit.py` | `--project <id>`, `--dry-run` |
| `scripts/gs evolve` | Read-only evolution & safe landing plan (`--apply` routes to `scripts/gs-evolve.py`) | `--symbol <sym>`, `--max-depth N`, `--json`, `--corpus`, `--store`, `--cache-dir`, `--no-cache` |
| `scripts/gs handoff --json` | Emit deterministic `gs-handoff/v1` card (`head_sha`, `graph_hash`, counts, `land_helper`) | `--symbol <sym>`, `--max-depth N`, `--json`, `--cache-dir`, `--no-cache` |

Note: `scripts/gs query` and `scripts/gs impact` route to the pure-GS zero-libc CLIs (`scripts/pure-gs/gs_query.elf`, `scripts/pure-gs/gs_impact_cli.elf`) unless `--semantic`, `--json`, `--corpus`, or `--store` is passed as the first argument.

## Content-Addressed Graph Cache

- **Location & schema**: `.gs-cache/impact-graph/graph-v1.json` (`gs-impact-cache/v1`), overrideable with `--cache-dir <dir>` or bypassed with `--no-cache`.
- **Integrity**: Written atomically via temp file + `os.replace`. Reads verify `schema`, `payload_sha256` against canonical JSON of `graph`, and `graph.graph_hash`.
- **Fail-closed behavior**: Any JSON corruption, invalid schema, missing integrity field, or SHA-256 mismatch exits with **`rc=4` (`CACHE_TAMPERED`)**.
- **Freshness**: Cache hits require `stat_digest` to match the current corpus; stale caches rebuild transparently.

## Pre-Build Capability Contracts

`scripts/gs build --target <target> --project <id> [--dry-run]` checks the project entry in `gs.projects.jsonl` against target capabilities before invoking `scripts/gs-target-emit.py`:

- Valid pair (e.g. `--target x86_64-linux-elf64 --project greenchat --dry-run`): exits `0` with `project_target_status: "verified"` and mapped capability statuses.
- Planned target (e.g. `--target windows-x86_64 --project greenchat --dry-run`): exits `3`.
- Unsupported capability on target (e.g. `--target wasm32-mvp --project myvpn --dry-run`): exits `3`.
- Unknown project or invalid `--target`: exits `2`.

## Pre-Commit & CI Contract

Both `.githooks/pre-commit` (step 5) and `.github/workflows/ci.yml` execute the same fail-closed contract without altering existing pure-GS gates (`GS_CANON`, `GS_CONTINUATION`, `gs_doctor.elf`, fixed-point bootstrap, or C-FREEZE):

1. `scripts/gs graph --json >/dev/null` — verifies cache integrity (exits `4` on tamper) or populates the cache.
2. `scripts/gs verify --changed-files <paths...>` — runs `scripts/verify-mandatory-catalog.py --no-discovery` plus targeted `scripts/test-cross-module-mutations.py` checks (`--domain` for mapped domains, otherwise `--changed-files`). CI falls back to `scripts/gs verify` when no file diff is available.
3. CI also runs `python3 scripts/test-gs-control-plane-impact.py` (cold/warm cache, `det=2/2`, tamper `rc=4`, smart verify, capability contracts, evolve/handoff, fail-closed checks).

## Quick Verification Recipes

```sh
# 1. Graph summary (warm hit after first run)
scripts/gs graph --json

# 2. Symbol lookup & transitive blast radius
scripts/gs query --semantic --json hash_symbol
scripts/gs impact --semantic --json hash_symbol

# 3. Smart verification plan for changed files
scripts/gs verify --dry-run --changed-files tools/gs-symbol-store/gs_symstore_engine.gs

# 4. Pre-build capability contract check
scripts/gs build --target x86_64-linux-elf64 --project greenchat --dry-run

# 5. Evolution plan & deterministic handoff card
scripts/gs evolve --symbol hash_symbol
scripts/gs handoff --json

# 6. Full control-plane selftest
python3 scripts/test-gs-control-plane-impact.py
```

## Safe Landing

Land changes directly onto `main`/`origin/main` via the `flock`-protected isolated-index helper:

```sh
scripts/gs-land-catalog.sh "<commit message>" <repo-rel-file...>
```
