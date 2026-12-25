# gs_all_trees_master_gate (v5) — MANIFEST

**Task:** `GSR-ALL-TREES-MASTER-GATE-V5`
**Host:** `de3`
**Path:** `selfhost-pure-gs/gates/all-trees/`

## Artifact Metadata

| Field | Value |
|---|---|
| Binary | `gs_all_trees_master_gate.elf` |
| Size | `10,000` bytes |
| SHA-256 (ELF) | `28013ad82a51d1f896075f515432e7028551c83eec20dd1ab374ebb87f2e2dd3` |
| Source | `gs_all_trees_master_gate.c` |
| SHA-256 (src) | `ea03977a4807fdf05a63b6da46a4b472b696b120e7a76399203486e687988916` |
| Deterministic Build | `DET=true` (`build1.elf == build2.elf`) |
| Linkage | `INTERP=0 DYN_SEC=0 NEEDED=0` (freestanding static zero-libc ELF64) |
| Runtime | `env -i PATH=""` + raw `fork`/`execve`/`wait4` with empty `envp = { NULL }` |

## Wired Master Gates (7/7)

| # | Name | Gate Binary | Argument |
|---|---|---|---|
| 1 | `subsystems` | `selfhost-pure-gs/subsystems/gate/subsystems_master_gate.elf` | `selfhost-pure-gs/subsystems` |
| 2 | `integration` | `integration/gate/integration_master_gate.elf` | `integration` |
| 3 | `native_app` | `integration/native-app/zero-libc/native_app_manifest_gate.elf` | `integration/native-app/zero-libc` |
| 4 | `legacy_convergence` | `selfhost-pure-gs/gates/legacy-convergence/legacy_convergence_master_gate.elf` | `selfhost-pure-gs/legacy-convergence` |
| 5 | `test_suites` | `selfhost-pure-gs/gates/test-suites/test_suites_master_gate.elf` | `test/zero-libc-core-suites` |
| 6 | `scripts_generators` | `selfhost-pure-gs/gates/scripts-generators/scripts_generators_master_gate.elf` | `scripts/zero-libc-generators` |
| 7 | `integration_legacy_js` | `selfhost-pure-gs/gates/integration-legacy-js/integration_legacy_js_audit_gate.elf` | `integration` |

## Exit Codes

- `0`: All 7/7 unified gates passed (`ALL_TREES_MASTER_GATE=PASS gates=7/7 ... zero_libc=PASS`).
- `2`: Invalid argv (`argc != 2` or empty arg).
- `3`: Missing or non-directory `repo_root`.
- `4`: Symlink detected (`repo_root` or any gate binary).
- `7`: Missing gate binary.
- `11`: Child gate exited non-zero.

## Fail-Closed Negative Test Suite (10/10 PASS)

| Case | Expected RC | Actual RC | Result |
|---|---|---|---|
| `argc0` | `2` | `2` | PASS |
| `argc2` | `2` | `2` | PASS |
| `empty_arg` | `2` | `2` | PASS |
| `missing_root` | `3` | `3` | PASS |
| `symlink_root` | `4` | `4` | PASS |
| `missing_gate1` | `7` | `7` | PASS |
| `nonzero_child` (gate 1) | `11` | `11` | PASS |
| `missing_gate7` | `7` | `7` | PASS |
| `symlink_gate7` | `4` | `4` | PASS |
| `nonzero_gate7` | `11` | `11` | PASS |
