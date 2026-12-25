# Pillar 5 ("Zero-MD Semantic Layer") Status & Benchmark Report

Generated: `2026-12-25` on `de3:/srv/projects/gs-code`  
Master gate: `./selfhost-pure-gs/gates/pillar5-master-gate.sh` (`--json` supported)

## Overall Gate Summary

- **Master gate**: `PILLAR5_MASTER_GATE=PASS` (`passed=9`, `failed=0`, `skipped=0`, `wall_ms=984` human / `980` JSON)
- **Zero-libc security gate**: `GS_ZERO_LIBC_SEC_GATE=PASS files=450 violations=0 sock_fail=0 wx_fail=0 openat_fail=0 o_nofollow=0400000 env=empty`
- **Replay benchmark**: `PILLAR5_REPLAY_BENCH=PASS machines=2 total=223 passed=223 failed=0 myvpn=111(48.192ms) billing=112(52.528ms) wall_ms=176`

## Pass/Fail Matrix (Live Measured)

| Gate | Status | `wall_ms` (human / JSON) | Result / Detail |
|---|---|---|---|
| `pillar5_zero_md_pilot` | PASS | 266 / 310 | `PILLAR5_ZERO_MD_SUITE=PASS domains=3/3` |
| `gs_law_check_selftest` | PASS | 138 / 154 | `GS_LAW_CHECK_SELFTEST=PASS passed=5 total=5` |
| `law_fixture_pass_core` | PASS | 29 / 36 | `GS_LAW_CHECK=PASS files=1 enums=2 laws=2 witnesses=5 topology=2 violations=0` |
| `law_fixture_fail_counterexample` | PASS | 33 / 36 | `neg_catch_rc=1 VIOLATION law:ru_dpi_bypass_mandatory witness=(r=Region::RU, dpi=true, loss=20, t=Transport::Direct)` |
| `law_fixture_fail_topology_edge` | PASS | 26 / 32 | `neg_catch_rc=1 VIOLATION topology:Ingress!->Tunnel path=Ingress->Decision->Transport->Tunnel` |
| `gs_replay_myvpn_session` | PASS | 42 / 44 | `GS_REPLAY=PASS total=16 passed=16 failed=0 latency_ms=6.289` |
| `pillar5_replay_bench` | PASS | 374 / 292 | `PILLAR5_NEG_CATCH=PASS target=billing_order_machine label=forbid_double_refund neg_rc=1` |
| `gs_map_selftest` | PASS | 15 / 13 | `GS_MAP_SELFTEST=PASS text=OK json=OK missing=FAIL_CLOSED symlink=REJECTED` |
| `gs_impact_selftest` | PASS | 14 / 13 | `GS_IMPACT_SELFTEST=PASS callers=OK callees=OK laws=OK effects=OK json=OK missing=FAIL_CLOSED symlink=REJECTED` |

## Negative Mutation Catches Verified

1. **Law counterexample (`fail_law_counterexample.law`)**: caught with `rc=1` (`VIOLATION law:ru_dpi_bypass_mandatory`, `must_failed(t == Transport::Bypass)`).
2. **Forbidden topology edge (`fail_topology_edge.law`)**: caught with `rc=1` (`VIOLATION topology:Ingress!->Tunnel`, path `Ingress->Decision->Transport->Tunnel`).
3. **Billing replay mutation (`billing_order_machine.elf`)**: caught with `rc=1` (`FIRST_DIVERGENCE`, `label=forbid_double_refund`).
4. **Pilot / ECS mutation checks**: `pillar5_myvpn_pilot.elf` (`ru_dpi_bypass_mandatory`) and `gamedev_ecs_zero_md.elf` (`no_wall_tunneling`) pass inside `verify_pilot.sh`.
5. **Hygiene / fail-closed**: `gs-map.sh` and `gs-impact.sh` both verify `missing=FAIL_CLOSED` and `symlink=REJECTED`.

## Zero-MD Domain Suite & MyVPN Reduction

From `MYVPN_COMPARISON.md` and live `wc -l -c`:

| File | Lines | Bytes | Key Measure |
|---|---:|---:|---|
| `myvpn_zero_md_mirror.gs` | 88 | 3,832 | `mvpn_v326_hi3`: 63 lines of 19-digit bitmasks reduced to 6-line closed-form formula (**-57 lines**), 0 magic codes, 100% parity |
| `pillar5_myvpn_pilot.gs` | 42 | 1,735 | `4/4 PASS` + negative DPI-bypass catch |
| `gamedev_ecs_zero_md.gs` | 35 | 1,329 | `4/4 PASS` incl. `forbids(Inventory)`, `gold_conservation`, negative `no_wall_tunneling` catch |
| `ui_layout_zero_md.gs` | 22 | 1,012 | `4/4 PASS` (`min_tap>=44`, `no_overlap`, `invalid_dim`) |
| **Total (`.gs` suite)** | **187** | **7,908** | Zero `.c` files, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""` |
