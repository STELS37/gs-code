# gs_all_trees_master_gate (v6) — MANIFEST

**Task:** `GSR-ALL-TREES-MASTER-GATE-V6`
**Host:** `de3`
**Path:** `selfhost-pure-gs/gates/all-trees/`

## Artifact Metadata

| Field | Value |
|---|---|
| Binary | `gs_all_trees_master_gate.elf` |
| Size | `10,136` bytes |
| SHA-256 (ELF) | `17a8edb63828c624b3b0d5977fc9f4318916cc19274c373f858918f2e8c04721` |
| Source | `gs_all_trees_master_gate.c` |
| SHA-256 (src) | `439fec194da2ffebb571f1bc8009401fd761e89918b412e0b30b03b87cddfa1e` |
| Deterministic Build | `DET=true` (`build1.elf == build2.elf`) |
| Linkage | `INTERP=0 DYN_SEC=0 NEEDED=0` (freestanding static zero-libc ELF64) |
| Runtime | `env -i PATH=""` + raw `fork`/`execve`/`wait4` with empty `envp = { NULL }` |

## Wired Master Gates (8/8)

| # | Name | Gate Binary | Argument |
|---|---|---|---|
| 1 | `subsystems` | `selfhost-pure-gs/subsystems/gate/subsystems_master_gate.elf` | `selfhost-pure-gs/subsystems` |
| 2 | `integration` | `integration/gate/integration_master_gate.elf` | `integration` |
| 3 | `native_app` | `integration/native-app/zero-libc/native_app_manifest_gate.elf` | `integration/native-app/zero-libc` |
| 4 | `legacy_convergence` | `selfhost-pure-gs/gates/legacy-convergence/legacy_convergence_master_gate.elf` | `selfhost-pure-gs/legacy-convergence` |
| 5 | `test_suites` | `selfhost-pure-gs/gates/test-suites/test_suites_master_gate.elf` | `test/zero-libc-core-suites` |
| 6 | `scripts_generators` | `selfhost-pure-gs/gates/scripts-generators/scripts_generators_master_gate.elf` | `scripts/zero-libc-generators` |
| 7 | `integration_legacy_js` | `selfhost-pure-gs/gates/integration-legacy-js/integration_legacy_js_audit_gate.elf` | `integration` |
| 8 | `native_app_host_suite` | `selfhost-pure-gs/gates/native-app-host-suite/native_app_host_suite_gate.elf` | `.` |

## Negative Fail-Closed Checks

- Gate 8 missing: `rc=7` (PASS)
- Gate 8 symlink: `rc=4` (PASS)
- Gate 8 non-zero child: `rc=11` (PASS)
