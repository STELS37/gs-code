# Phase 1 `.mjs` Retirement Plan

Audit of all **54** tracked `*.mjs` files (**7425786 B / 7.08 MB**) on `origin/main`.

## Summary

- `scripts/` active runtime invocations of `*.mjs`: **0**
- `.github/workflows/ci.yml` references to `*.mjs`: **0**
- `package.json` `scripts`: **0** `.mjs` calls (all routed to zero-libc `*.elf`)
- `package.json` `bin` entrypoints: `src/cli.mjs` (`gs-code`), `src/mcp-stdio.mjs` (`gs-code-mcp`)

| Tier | Count | Bytes | Share | Action |
| :--- | ---: | ---: | ---: | :--- |
| Zero-ref legacy | 7 | 69377 | 0.93% | Untrack via `git update-index --force-remove` (keep on disk) |
| Candidates for pure-GS replacement | 42 | 3461701 | 46.62% | Retire incrementally after `std/` + `gs_driver_p3` parity |
| Temporarily required | 5 | 3894708 | 52.45% | Keep until CLI/MCP cutover and pure-GS test oracles close |
| **Total** | **54** | **7425786** | **100.00%** | |

## Tier 1 — Zero-ref Legacy (Untracked in Git, Kept on Disk)

None are reachable from `src/cli.mjs` or `src/mcp-stdio.mjs`, none are referenced by `scripts/`, `.github/workflows/ci.yml`, `package.json`, `test/`, or `src/`, and internal imports form closed pairs:

- `bindings/gse4/gse4_http_json_client.mjs` — 3652 B (only imported by `gse4_unix_sock_client.mjs`)
- `bindings/gse4/gse4_unix_sock_client.mjs` — 2466 B
- `integration/native-app/browser.mjs` — 46951 B
- `integration/native-app/visual-observation.mjs` — 6059 B
- `integration/native-http1/build.mjs` — 5229 B
- `integration/native-json/build-stream.mjs` — 2063 B
- `integration/native-json/runtime.mjs` — 2957 B (only imported by `build-stream.mjs`)

## Tier 2 — Candidates for Pure-GS Replacement (42 files, 3461701 B)

### Phase 1b–2 (`integration/` helpers referenced by `src/` or sibling modules)

- `integration/http/frontend.mjs` — 1163 B
- `integration/http/verify.mjs` — 7576 B
- `integration/native-app/chromium.mjs` — 4345 B
- `integration/native-app/desktop.mjs` — 7173 B
- `integration/native-app/keyed.mjs` — 6514 B
- `integration/native-app/viewport.mjs` — 10253 B
- `integration/native-app/visual-knowledge.mjs` — 6805 B
- `integration/native-app/visual-review.mjs` — 5532 B
- `integration/native-app/visual-revision.mjs` — 8122 B

### Phase 2–3 (`src/` modules transitively imported by `bin` entrypoints)

- `src/evolution.mjs` — 1862391 B
- `src/native-proof.mjs` — 377947 B
- `src/native-record-buffer.mjs` — 203558 B
- `src/native-language.mjs` — 162906 B
- `src/adapters/typescript.mjs` — 123867 B
- `src/native-raster.mjs` — 100989 B
- `src/native-machine-linux.mjs` — 90308 B
- `src/snapshot.mjs` — 68524 B
- `src/native-machine-linux-frontend.mjs` — 58084 B
- `src/native-source-view.mjs` — 56633 B
- `src/native-codegen.mjs` — 55284 B
- `src/native-primary-directory.mjs` — 42219 B
- `src/native-parser-graph.mjs` — 27952 B
- `src/native-linear.mjs` — 23133 B
- `src/selfhost/bootstrap-targets.mjs` — 22756 B
- `src/native-parser.mjs` — 19124 B
- `src/zero-dep-schema.mjs` — 12661 B
- `src/selfhost/modules.mjs` — 12390 B
- `src/native-semantics.mjs` — 9862 B
- `src/selfhost/describe.mjs` — 9803 B
- `src/native-module-index.mjs` — 8508 B
- `src/native-curve.mjs` — 8028 B
- `src/native-index-search.mjs` — 7703 B
- `src/graph.mjs` — 6639 B
- `src/native-material.mjs` — 6360 B
- `src/native-affine.mjs` — 5371 B
- `src/native-raster-pixels.mjs` — 4406 B
- `src/native-raster-geometry.mjs` — 4098 B
- `src/native-layout.mjs` — 3756 B
- `src/native-motion.mjs` — 3081 B
- `src/native-vector.mjs` — 2928 B
- `src/native-ordered-page.mjs` — 1571 B
- `src/native-path.mjs` — 1378 B

## Tier 3 — Temporarily Required (5 files, 3894708 B)

- `src/cli.mjs` — 2399541 B (`package.json` `bin.gs-code`; exit after `std/gs_cli_router.gs` + `gs_driver_p3` cutover)
- `src/mcp-stdio.mjs` — 1480101 B (`package.json` `bin.gs-code-mcp`; exit after native zero-libc MCP server cutover)
- `test/fixtures/native-http-date.mjs` — 2605 B (referenced by `test/helpers/zero-libc/gs_test_helpers_oracle_gs.gs`, `test/pure-gs/test_http_date_guard.gs`)
- `test/helpers/mcp-elf-client.mjs` — 8443 B (referenced by `test/helpers/zero-libc/gs_test_helpers_oracle_gs.gs`, `test/pure-gs/test_mcp_client_env_guard.gs`)
- `test/helpers/raster-png-decode-elf.mjs` — 4018 B (referenced by `test/helpers/zero-libc/gs_test_helpers_oracle_gs.gs`, `test/pure-gs/test_raster_png_budget_guard.gs`)

## Exit Criteria per Wave

1. Replace module logic with zero-libc `std/*.gs` or `selfhost-pure-gs/` binary.
2. Wire verification into `scripts/gs-test-all.sh` (building temporary `.elf` into `/tmp/` and removing in `finally:`).
3. Confirm zero active callers in `scripts/`, `.github/workflows/ci.yml`, `package.json`, `test/`, and `src/`.
4. Untrack via `git update-index --force-remove` under `flock -x .git/gs-land.lock`.
