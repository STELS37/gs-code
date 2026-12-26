# GS Code Zero-Libc Audit Report (P49)

**Verified on `de3:/srv/projects/gs-code/` (`origin/main @ 9ae7669e` baseline, 2026-12-26).**
Excludes fenced paths: `src/selfhost/sha256.gs`, `docs/provenance/{cold,verify}.py`, `integration/`, `selfhost-pure-gs/`, `gs-land.sh`, `run-multilang-empirical.sh`, `bench_arena_harness.*`, `examples/zero-copy-frame-abi/test_{office_managers,slteshka}_parity.sh`.

## Current Closure Metrics
- `SHA256SUMS` across `{tools,examples,tests,test,docs}/`: **129/129 OK** (`FAIL=0`).
- Non-oracle `readelf` `.sh` scripts across entire non-fenced repo (after P49 fix to `benchmarks/agentic-arena/abi-v2-real-e2e/run_abi_v2_real_e2e.sh`): **0** (all `phase*/build.sh` use `ops_policy_oracle_gs.elf` mode=5; `run_abi_v2_real_e2e.sh` uses `arena_policy_oracle_gs.elf` mode=8).
- `test/zero-libc-core-suites/phase88..phase115/verify_parity.py`: **28/28** wired to `ops_policy_oracle_gs.elf` (mode=5, stdlib ELF64 phdr parser, `env={}`).
- Actual `python3`/`node`/`perl`/`ruby` execs in `{tools,examples,tests,test,docs}/*.sh`: **0**.
- Suite gate: `SUITE_GATE_P49=0 57` (`gs_non_selfhost_oracle_suite_gate.elf`, 6,922 B).

## Non-Fenced File Inventory (outside `.venv/`, `integration/`, `selfhost-pure-gs/`)
| Top Dir | `.c` | `.sh` | `.py` | `.mjs` |
| --- | ---: | ---: | ---: | ---: |
| `test/` | 121 | 120 | 28 | 3 |
| `scripts/` | 3 | 73 | 0 | 0 |
| `src/` | 1 | 0 | 12 | 35 |
| `tools/` | 3 | 8 | 0 | 0 |
| `examples/` | 3 | 11 | 0 | 0 |
| `std/` | 2 | 0 | 0 | 0 |
| `benchmarks/` | 0 | 3 | 1 | 0 |
| `bindings/` | 0 | 0 | 0 | 2 |
| `pillar5/` | 0 | 2 | 0 | 0 |

## Next Large Architectural Targets
### Largest remaining non-fenced `.c` files
1. `std/verify_stdlib_suite.c` — `322,599 B`
2. `tools/gs-symbol-store/gs_symstore_cas.c` — `79,035 B`
3. `tools/gs-symbol-store/symbol_store_core.c` — `37,464 B`
4. `tools/gs-std-dedup/gs_std_dedup.c` — `37,152 B`
5. `src/native-tensor-cpu.c` — `35,566 B`
6. `test/zero-libc-core-suites/gate/core_tests_suite_gate.c` — `19,095 B`

### Largest remaining non-fenced `.mjs` files
1. `src/cli.mjs` — `2,399,541 B`
2. `src/evolution.mjs` — `1,862,391 B`
3. `src/mcp-stdio.mjs` — `1,480,101 B`
4. `src/native-proof.mjs` — `377,947 B`
5. `src/native-record-buffer.mjs` — `203,558 B`
