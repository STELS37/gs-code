# Integration Legacy JS Audit & Inventory Gate

- **Task ID**: `GSR-INTEGRATION-LEGACY-JS-AUDIT-AND-GATE`
- **Binary**: `integration_legacy_js_audit_gate.elf` (`13,952 B`, zero-libc ELF64, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`)
- **SHA-256**: `7cb96cc100049e00a9973f8eed63defe0a9a6b01064a590e45db1be924c20889`
- **Source**: `integration_legacy_js_audit_gate.c` (links `selfhost-pure-gs/runtime/gs_rt_{fs,proc,crypto,arena}.s`)
- **Usage**: `env -i PATH="" ./integration_legacy_js_audit_gate.elf <integration-dir>`

## Guarantees
1. Recursively walks `<integration-dir>` (`MAX_DEPTH=8`, static per-depth `getdents64` buffers, `O_NOFOLLOW`).
2. Fails closed on any unallowlisted `.js`/`.mjs` (`rc=5`), any `.mcpbackup.` (`rc=5`), any symlink (`rc=4`), bad args (`rc=2`), or missing/non-dir root (`rc=3`).
3. Emits `INTEGRATION_LEGACY_JS_AUDIT_GATE=PASS found=<N>/14 superseded=<S> active_host=<A> unallowlisted=0 bak=0 syms=0`.

## Complete Inventory of 14 Remaining `.mjs` Files (`origin/main` `064f08bc`)

### Tier 1 — Superseded by Existing Zero-Libc ELF64 / Pure-GS Cores (11/14, read-only compat imports)
| File | Size | Refs | Parity Replacement |
|---|---:|---:|---|
| `integration/http/frontend.mjs` | 1,163 B | 23 | `integration/http/zero-libc/gs_http_frontend_observer.elf` |
| `integration/http/verify.mjs` | 6,386 B | 126 | `integration/http/zero-libc/gs_http_frontend_observer.elf`, `gs_http_wallet_client.elf` |
| `integration/native-http1/build.mjs` | 5,229 B | 3 | `integration/native-http1/zero-libc/gs_http1_contract_gate.elf` |
| `integration/native-json/build-stream.mjs` | 2,063 B | 3 | `integration/native-json/zero-libc/gs_json_runtime_codec.elf` |
| `integration/native-json/runtime.mjs` | 2,957 B | 7 | `integration/native-json/zero-libc/gs_json_runtime_codec.elf` |
| `integration/native-app/keyed.mjs` | 6,514 B | 4 | `integration/native-app/zero-libc/native_app_keyed_order.elf` |
| `integration/native-app/visual-observation.mjs` | 6,059 B | 3 | `integration/native-app/zero-libc/native_app_visual_assess.elf` |
| `integration/native-app/visual-review.mjs` | 5,425 B | 11 | `integration/native-app/zero-libc/native_app_visual_assess.elf` |
| `integration/native-app/viewport.mjs` | 10,253 B | 12 | `selfhost-pure-gs/cores-bundle-42/src/gs_viewport_core.gs` |
| `integration/native-app/visual-knowledge.mjs` | 6,725 B | 7 | `selfhost-pure-gs/cores-bundle-28/src/gs_visual_knowledge_core.gs` |
| `integration/native-app/visual-revision.mjs` | 8,042 B | 10 | `selfhost-pure-gs/cores-bundle-29/src/gs_visual_revision_core.gs` |

### Tier 2 — Active Host Harnesses Pending Zero-Libc Replacement (3/14)
| File | Size | Refs | Role & Closure Plan |
|---|---:|---:|---|
| `integration/native-app/chromium.mjs` | 4,345 B | 6 | Chromium launcher/CDP helper — port to zero-libc process/socket driver first (smallest blast radius). |
| `integration/native-app/desktop.mjs` | 7,173 B | 14 | Desktop native renderer harness — port after `chromium.mjs` and migrate `src/cli.mjs` / `test/native-affine.test.mjs`. |
| `integration/native-app/browser.mjs` | 46,951 B | 3 | Playwright/Chromium orchestration harness — retire last once `chromium.mjs` + `desktop.mjs` parity gates land. |

## Prioritized Closure Plan
1. **P1**: Keep all 11 Tier-1 files fenced read-only until `test/`, `scripts/`, and `package.json` callers are migrated to invoke their parity ELFs directly.
2. **P1**: Port `chromium.mjs` -> `desktop.mjs` -> `browser.mjs` under `integration/native-app/zero-libc/` with parity gates.
3. **P2**: Delete Tier-1 then Tier-2 `.mjs` files in atomic PRs and tighten `ALLOWLIST_COUNT` down to `0`.

## Verified Baseline
- Live: `INTEGRATION_LEGACY_JS_AUDIT_GATE=PASS found=14/14 superseded=11 active_host=3 unallowlisted=0 bak=0 syms=0`
- Negative suite: `9/9_PASS` (`argc0=2`, `argc2=2`, `empty_arg=2`, `missing_root=3`, `allowlisted_ok=0`, `unallowlisted_mjs=5`, `unallowlisted_root_js=5`, `forbidden_bak=5`, `symlink=4`).
