# Pillar 5 ("Zero-MD Semantic Layer") Status & Benchmark Report

Generated: `2026-12-25` on `de3:/srv/projects/gs-code`  
Master gate: `./selfhost-pure-gs/gates/pillar5-pure-gate/pillar5_pure_gate.elf` (`mode=0` runs all 9 pure-GS suites / 47 embedded assertions; `pillar5-master-gate.sh` and 4 zero-caller Pillar 5 `.sh` runners retired)

## Overall Gate Summary

- **Pure-GS Master Verifier ELF**: `pillar5_pure_gate.elf` (`26,835 B`, `DET=true INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, 9 suites / 47 embedded assertions `PASS=100%`, fail-closed `-999`)
- **Retired `.sh` runners under `selfhost-pure-gs/gates/`**: **`31 → 26` (`-5`)** — deleted `pillar5-master-gate.sh`, `pillar5-machine-conformance/verify_machine_conformance.sh`, `pillar5-machine-replay/run_replay_bench.sh`, `pillar5-zero-md/verify_pilot.sh`, `pillar5-enum-corpus/verify_corpus.sh` (all had 0 external callers)
- **Prior Master Gate (before `.sh` retirement)**: `PILLAR5_MASTER_GATE=PASS` (`passed=10`, `failed=0`, `skipped=0`, `wall_ms=1707` human / `1844` JSON)
- **Zero-libc security gate**: `GS_ZERO_LIBC_SEC_GATE=PASS files=399 violations=0 sock_fail=0 wx_fail=0 openat_fail=0 o_nofollow=0400000 env=empty`
- **Machine conformance corpus**: `P5_MACHINE_CONFORMANCE_VERIFY PASS=63 FAIL=0` (`E_P5_MACH_*` `-501..-507`, `MyVpnSession` & `BillingOrder`, commit `91c8804d`)
- **Replay benchmark**: `PILLAR5_REPLAY_BENCH=PASS machines=2 total=223 passed=223 failed=0 myvpn=111(48.192ms) billing=112(52.528ms) wall_ms=176`

## Pass/Fail Matrix (Live Measured)

| Gate | Status | `wall_ms` (human / JSON) | Result / Detail |
|---|---|---|---|
| `pillar5_zero_md_pilot` | PASS | 297 / 313 | `PILLAR5_ZERO_MD_SUITE=PASS domains=3/3` |
| `gs_law_check_selftest` | PASS | 158 / 173 | `GS_LAW_CHECK_SELFTEST=PASS passed=5 total=5` |
| `law_fixture_pass_core` | PASS | 39 / 36 | `GS_LAW_CHECK=PASS files=1 enums=2 laws=2 witnesses=5 topology=2 violations=0` |
| `law_fixture_fail_counterexample` | PASS | 28 / 36 | `neg_catch_rc=1 VIOLATION law:ru_dpi_bypass_mandatory witness=(r=Region::RU, dpi=true, loss=20, t=Transport::Direct)` |
| `law_fixture_fail_topology_edge` | PASS | 27 / 34 | `neg_catch_rc=1 VIOLATION topology:Ingress!->Tunnel path=Ingress->Decision->Transport->Tunnel` |
| `gs_replay_myvpn_session` | PASS | 43 / 45 | `GS_REPLAY=PASS total=16 passed=16 failed=0 latency_ms=8.792` |
| `pillar5_replay_bench` | PASS | 451 / 433 | `PILLAR5_NEG_CATCH=PASS target=billing_order_machine label=forbid_double_refund neg_rc=1` |
| `gs_map_selftest` | PASS | 16 / 20 | `GS_MAP_SELFTEST=PASS text=OK json=OK missing=FAIL_CLOSED symlink=REJECTED` |
| `gs_impact_selftest` | PASS | 17 / 20 | `GS_IMPACT_SELFTEST=PASS callers=OK callees=OK laws=OK effects=OK json=OK missing=FAIL_CLOSED symlink=REJECTED` |
| `pillar5_machine_conformance` | PASS | 569 / 669 | `verify_machine_conformance.sh: OK` (`63/63 PASS`, `E_P5_MACH_* -501..-507`) |

## Negative Mutation Catches Verified

1. **Law counterexample (`fail_law_counterexample.law`)**: caught with `rc=1` (`VIOLATION law:ru_dpi_bypass_mandatory`, `must_failed(t == Transport::Bypass)`).
2. **Forbidden topology edge (`fail_topology_edge.law`)**: caught with `rc=1` (`VIOLATION topology:Ingress!->Tunnel`, path `Ingress->Decision->Transport->Tunnel`).
3. **Billing replay mutation (`billing_order_machine.elf`)**: caught with `rc=1` (`FIRST_DIVERGENCE`, `label=forbid_double_refund`).
4. **Machine static verifier (`machine_static_verifier.elf`)**: catches all 7 `E_P5_MACH_*` codes (`-501..-507`: unknown symbol, bad initial, ambiguous edge, unreachable state, deadlock, terminal outgoing edge, impure guard) plus out-of-range fail-closed `-1` in `machine_step_lowered.elf`.
5. **Pilot / ECS mutation checks**: `pillar5_myvpn_pilot.elf` (`ru_dpi_bypass_mandatory`) and `gamedev_ecs_zero_md.elf` (`no_wall_tunneling`) pass inside `verify_pilot.sh`.
6. **Hygiene / fail-closed**: `gs-map.sh` and `gs-impact.sh` both verify `missing=FAIL_CLOSED` and `symlink=REJECTED`.

## Zero-MD Domain Suite & MyVPN Reduction

From `MYVPN_COMPARISON.md` and live `wc -l -c`:

| File | Lines | Bytes | Key Measure |
|---|---:|---:|---|
| `myvpn_zero_md_mirror.gs` | 88 | 3,832 | `mvpn_v326_hi3`: 63 lines of 19-digit bitmasks reduced to 6-line closed-form formula (**-57 lines**), 0 magic codes, 100% parity |
| `pillar5_myvpn_pilot.gs` | 42 | 1,735 | `4/4 PASS` + negative DPI-bypass catch |
| `gamedev_ecs_zero_md.gs` | 35 | 1,329 | `4/4 PASS` incl. `forbids(Inventory)`, `gold_conservation`, negative `no_wall_tunneling` catch |
| `ui_layout_zero_md.gs` | 22 | 1,012 | `4/4 PASS` (`min_tap>=44`, `no_overlap`, `invalid_dim`) |
| **Total (`.gs` suite)** | **187** | **7,908** | Zero `.c` files, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""` |
