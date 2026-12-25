# Zero-Node & Zero-Libc Status

Verified live at `origin/main` (`f5913df8`, 2026-12-25). All listed commands execute with `env -i PATH=""`, `O_NOFOLLOW=0400000`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`.

## Verified Surface

| Surface | Status | Live Metric |
| --- | --- | --- |
| `package.json` | Zero-Node | `zero_node_total_scripts=21`, `package_json_node_scripts=0`, `legacy_fallback_scripts=0` |
| `.github/workflows/*.yml` | Zero-Node / Zero-Python | `ci.yml`, `gs-verify-all.yml`, `pure-gs-revolution.yml` — `0` actual `node`/`npm`/`npx`/`python`/`pip` executions |
| `scripts/` hot paths | Zero-Node | `hot_node_calls=0`, `active_scripts_mjs=0`, `dev_js_tests_mjs=2` (ported by `gs_dev_test_runner.elf`, `352==352` parity), `archived_scripts_mjs=118` |
| `src/` reference JS/MJS | Reference only | `src_mjs=377`, `src_generated_mjs=0`, `src_legacy_bridge_mjs=0` |
| Native runtime dispatch | Zero-Libc | `native_runtime_covered=296/296`, `dispatch_routes=15` |
| Unified master gate | PASS | `suites_pass=43 suites_fail=0 total=43 manifests_pass=19 manifests_fail=0 files_ok=271 files_fail=0` |
| Integration verify core | PASS | `dirs=32/32 entries=414 elfs=180 probes=9 zero_libc=1 zero_py=1` |
| Test corpus gate | PASS | `elfs=111/111 selftests=111 gate_checks=9 lr_parity=41 zero_libc=1 zero_py=1` |
| Hermetic end-to-end proof | PASS | `passed=18/18 failed=0 zero_node=true zero_python=true` |
| All-trees CI gate | PASS | `pass=12 fail=0 total=12 manifest_rc=0` |

## Verification Commands

```sh
# Full pure-POSIX zero-Node doctor (unified master gate + integration verify + test corpus gate)
sh scripts/gs-zero-node-doctor.sh

# All-trees CI gate (12/12 zero-libc ELF64 suites + SHA256SUMS manifest)
env -i PATH="" ./integration/all-trees-master-gate/gs_all_trees_ci_gate.elf .

# Hermetic end-to-end proof (10 core ELFs + 8 promoted package.json commands)
env -i PATH="" ./integration/zero-node-hermetic-proof/gs_hermetic_proof.elf --run

# Live Node inventory audit summary
env -i PATH="" ./integration/live-node-audit/gs_live_node_audit.elf summary

# Agent-ecosystem onboarding gate (rev 0 -> 1 -> 2, 8/8 parity, 6/6 fail-closed)
env -i PATH="" ./integration/agent-ecosystem-gate/gs_agent_ecosystem_gate.elf --run

# Zero-libc port of scripts/dev-js-tests (352/352 discovery parity, fixture 3/3, neg 4/4)
env -i PATH="" ./integration/dev-js-tests-gs/gs_dev_test_runner.elf --selftest

# Pure-GS docs scan check
env -i PATH="" ./integration/pkg-cli-gs/gs_pkg_cli.elf docs examples
```
