# Zero-Node & Zero-Libc Status

Verified live at `origin/main` (`038e500d`, 2026-12-25). All listed commands execute with `env -i PATH=""`, `O_NOFOLLOW=0400000`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`.

## Verified Surface

| Surface | Status | Live Metric |
| --- | --- | --- |
| `package.json` | Zero-Node | `zero_node_total_scripts=21`, `package_json_node_scripts=0`, `legacy_fallback_scripts=0` |
| `.github/workflows/*.yml` | Zero-Node / Zero-Python | `ci.yml`, `gs-verify-all.yml`, `pure-gs-revolution.yml` — `0` actual `node`/`npm`/`npx`/`python`/`pip` executions |
| `scripts/` hot paths | Zero-Node | `hot_node_calls=0`, `active_scripts_mjs=0`, `dev_js_tests_mjs=2` (ported by `integration/dev-js-tests-gs/gs_dev_test_runner.elf`, `352==352` parity), `archived_scripts_mjs=118` |
| `src/` reference JS/MJS | Reference only | `src_mjs=377`, `src_generated_mjs=0`, `src_legacy_bridge_mjs=0` |
| Native runtime dispatch | Zero-Libc | `native_runtime_covered=296/296`, `dispatch_routes=15` |
| Zero-Node doctor ELF | PASS | `GS_ZERO_NODE_DOCTOR=PASS` (`integration/zero-node-doctor-gs/gs_zero_node_doctor.elf`) |
| Unified master gate | PASS | `suites_pass=43 suites_fail=0 total=43 manifests_pass=19 manifests_fail=0 files_ok=273 files_fail=0 wall_ms=79` |
| Integration verify core | PASS | `dirs=32/32 entries=414 elfs=180 probes=9 zero_libc=1 zero_py=1` |
| Test corpus gate | PASS | `elfs=111/111 selftests=111 gate_checks=9 lr_parity=41 elapsed_ms=61 zero_libc=1 zero_py=1` |
| Test `.mjs` core gate | PASS | `crypto=15 merkle=2 json=8 http=6 time=4 core_mjs=47/47 zero_libc=1 zero_node=1` |
| Examples runner | PASS | `EXAMPLES_ALL_OK json=22 entries=13 bytes=13664 fnv1a64=53ddb8ba4ba38c26` (`369.5x` vs Node) |
| Frontend 3-orch parser gate | PASS | `MASTER_GATE_PASS 4/4 SHA256SUMS_OK=5 PARSER_CASES=34` |
| Hermetic end-to-end proof | PASS | `passed=18/18 failed=0 zero_node=true zero_python=true` |
| All-trees CI gate | PASS | `pass=21 fail=0 total=21 manifest_rc=0 wall_ms=1423` |
| Docs parity gate | PASS | `GS_DOCS_PARITY_ALL=PASS docs=48 missing=0 symlink_blocked=0 traversal_blocked=0` (`integration/docs-parity-gate/gs_docs_parity_gate.elf`) |
| `O_NOFOLLOW` audit | PASS | `GS_NOFOLLOW_AUDIT=PASS files=868 violations=0` (`integration/nofollow-audit/gs_nofollow_audit.elf`) |

## Verification Commands

```sh
# Zero-libc Zero-Node doctor (unified master gate + integration verify + test corpus gate + test-mjs core)
env -i PATH="" ./integration/zero-node-doctor-gs/gs_zero_node_doctor.elf .

# All-trees CI gate (21/21 zero-libc ELF64 suites + SHA256SUMS manifest)
env -i PATH="" ./integration/all-trees-master-gate/gs_all_trees_ci_gate.elf .

# Recursive docs link & O_NOFOLLOW invariant gate (README + docs/**/*.md + integration/**/README.md)
env -i PATH="" ./integration/docs-parity-gate/gs_docs_parity_gate.elf .

# Repository-wide O_NOFOLLOW audit (868 files, 0 violations)
env -i PATH="" ./integration/nofollow-audit/gs_nofollow_audit.elf .

# Test corpus gate (111/111 ELF harnesses + 9 gate checks + 41 LR parity)
env -i PATH="" ./integration/test-corpus-gate/gs_test_corpus_gate.elf verify-all .

# Test .mjs core gate selftest
env -i PATH="" ./integration/test-mjs-core-gate/gs_test_mjs_core_gate.elf --selftest

# Full examples audit (22/22 JSON + 13 subdir entries under O_NOFOLLOW=0400000)
env -i PATH="" ./integration/bench-examples-gs/gs_examples_runner.elf verify-all-examples examples

# Frontend 3-orch parser & JSONC regression gate (34 pure-GS cases)
env -i PATH="" ./integration/src-final-3-orch/src_final_3_orch_gate.elf ./integration/src-final-3-orch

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
