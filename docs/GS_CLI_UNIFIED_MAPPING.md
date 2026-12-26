# Unified Native `gs` & `gs mcp` Convergence Map (Contour 3)

Maps every subcommand of `scripts/gs` (44,829 B / 1,279 LOC POSIX `.sh`) plus the remaining foreign runtime files (`src/mcp-stdio.mjs`, `src/cli.mjs`, `9 .c + 22 .h`) onto the **8 orthogonal native commands** (`new | build | run | test | check | sym | cas | doctor`) plus `mcp` and `bootstrap` defined in `std/gs_unified_router.gs`.

## 1. Subcommand Collapse (`scripts/gs` → 10 Native Slots)

| Native Command | Legacy `scripts/gs` Subcommands | Mutating | Router ID |
|---|---|---|---|
| `gs new` | `init`, `new`, `new-service` | yes | 1 |
| `gs build` | `build`, `compile`, `record-lower`, `semantic-lower`, `rebuild-kernels`, `semantic-export` | yes | 2 |
| `gs run` | `run`, `run-sandboxed`, `trace-replay`, `replay`, `sym-replay` | no | 3 |
| `gs test` | `test`, `bench`, `apps`, `contracts`, `parity`, `office-math-gate`, `semantic-suite` | no | 4 |
| `gs check` | `lint`, `audit-tree`, `audit-tmp`, `exec-det`, `verify`, `verify-all`, `verify-deps`, `release-check`, `canon`, `anticopy`, `dedup`, `topology-check`, `topology-prove`, `machine-prove`, `law-check`, `law-verify`, `proof-summary`, `semantic-audit`, `effect-check`, `effect-bpf`, `autofix`, `handoff`, `ci-stats` | no | 5 |
| `gs sym` | `query`, `patch`, `sym-query`, `sym-patch`, `map`, `xray`, `xray-impact`, `impact`, `graph`, `semantic-diff`, `evolve`, `evolve-apply`, `cap`, `arena` | yes | 6 |
| `gs cas` | `activate`, `rollback`, `verify-receipts`, `pins-list`, `pins-prune`, `supply-chain-verify`, `receipts-verify-all`, `cache-stats`, `cache-gc`, `seal` | yes | 7 |
| `gs doctor` | `doctor`, `help`, `target-route` | no | 8 |
| `gs mcp` | `mcp` (JSON-RPC 2.0 stdio server skeleton in `std/gs_unified_router.gs`) | no | 9 |
| `gs bootstrap` | `bootstrap` (cold-start stage rebuild) | yes | 10 |

## 2. Fenced Foreign Entrypoints (Do Not Touch Until Cutover)
- `src/mcp-stdio.mjs` — 24,530 LOC / 1,480,101 B (MCP stdio server; target replacement: native `gs mcp`).
- `src/cli.mjs` — 40,743 LOC / 2,399,541 B (symlinked from `/usr/local/bin/gs-code`; target replacement: native `gs`).

## 3. Remaining C / Header Inventory (`9 .c + 22 .h`)
### `.c` (9)
1. `examples/cap-io-service/gs_cap_bpf_run.c` → replace with pure-GS `gs_cap_bpf_run_proto.elf` / `gs run --sandbox`
2. `integration/native-http-probe-zero-libc/gs_http_probe.c` → `std/http1.gs` + `std/net_contract.gs`
3. `integration/native-https-client-zero-libc/gs_dns_x509.c` → `std/dns.gs` + `std/x509_tbs_layout.gs`
4. `integration/native-https-client-zero-libc/gs_https_client.c` → `std/tls13.gs` + `std/io.gs`
5. `integration/native-https-client-zero-libc/gs_https_fetch.c` → `std/tls13.gs` + `std/http1.gs`
6. `integration/native-mail-proto-zero-libc/gs_imap_proto.c` → pure-GS protocol module
7. `integration/native-mail-proto-zero-libc/gs_smtp_proto.c` → `std/smtp_line_parse.gs`
8. `selfhost-pure-gs/runtime/gs_driver_p3.c` → **fenced** until Contour 2 self-host cutover
9. `src/native-tensor-cpu.c` → **fenced** until Contour 4 SIMD/tensor cutover

### `.h` (22)
Grouped by domain: `bindings/gse4/gse4_service.h` (1), `integration/*/*.h` (13), `selfhost-pure-gs/gates/*/*.h` (5), `selfhost-pure-gs/runtime/*.h` (2), `tools/common/gs_tool_rt.h` (1, **fenced**).

## 4. Verification Snapshot (Contour 3 First Cut)
- `STD_DUPLICATE_FNS=0` across all `std/*.gs` (eliminated `p4`, `ub`, `wr_b`, `read_all_step`).
- Consolidated canonical byte/LE buffer helpers into `std/io.gs` (`std_io_ub`, `std_io_wr_b`, `std_io_rd32le`, `std_io_rd64le`, `std_io_wr32le`, `std_io_wr64le`).
- `std/gs_unified_router.gs` compiled zero-libc with `DET=2/2`, `ELF64=OK`, `PT_INTERP=0`, `PT_DYNAMIC=0`.
