# `selfhost-pure-gs/gates/**/*.sh` Retirement Audit

Progress: **`31 → 26 → 20 → 10 → 5` `.sh` files (`-26` retired, `-83.9%`)**.

## Retired in This Commit (`-5`, `external_callers=0`)

Absorbed pure least-privilege seccomp-BPF policy and stateful capability service invariants into `pillar5_pure_gate.elf` (`30,611 → 37,315 B`, `sha256=4f884d0171aa7844f66f334e6e6b390e4962052f55ec22a5f26c4b89ea39920b`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, **12 suites / 78 embedded assertions**, `mode=11` + `mode=12` + `mode=13 -> -999`, `PASS=18/18`):

- `effect-seccomp/verify_all.sh` — orchestrated the 3 retired sub-runners and verified the 7 existing zero-libc ELFs (`GS_UNIFIED_CLI_SECCOMP_SUITE=PASS profiles=5/5 bindings=4/4 edges=3/3 neg=9/9 sha256sum=21/21`).
- `effect-seccomp/verify_cli_abi.sh` — verified `native_cli_abi_plan.elf` & `cli_profile_bridge.elf` (`GS_NATIVE_CLI_ABI_GATE=PASS pos=9/9 neg=10/10`).
- `effect-seccomp/verify_emit.sh` — verified `seccomp_bpf_emit.elf` (`GS_SECCOMP_BPF_EMIT_GATE=PASS pos=7/7 neg=5/5 fixture_parity=80B/80B`).
- `effect-seccomp/verify_plan.sh` — verified `effect_seccomp_plan.elf` (`GS_EFFECT_PLAN_GATE=PASS pos=9/9 neg=8/8`).
- `stateful-cap-service/build_and_test.sh` — capability/fail-closed policy (`5/6/7/8/10/11/12`) absorbed into `pillar5_pure_gate.elf` Suite 12 (`mode=12`).

## Previously Retired (`-21`)

- In `25d8dcbf` (`-10`): `bundles-110/{verify_gate,build}.sh`, `master-suites-gate/verify_gate.sh`, `subsystems-gate/verify_gate.sh`, `parity-3775/build.sh`, `zero-md-semantic/build_and_test.sh`, `frame-abi/build_and_test.sh`, `frame-abi-apps/build_and_test.sh`, `frame-envelope/build_and_test.sh`, `record-views/build_and_test.sh`.
- In `7d94ead0` (`-6`): `abi-v2-conformance/verify_conformance.sh`, `abi-bindings/verify_abi_bindings.sh`, `pillar5-law-gate/build.sh`, `evolution-engine-gs/build_and_test.sh`, `src-core-gs/build_and_test.sh`, `native-authoring-kernel-v2/build_and_test.sh`.
- In `78ee595e` (`-5`): `pillar5-master-gate.sh`, `pillar5-machine-conformance/verify_machine_conformance.sh`, `pillar5-machine-replay/run_replay_bench.sh`, `pillar5-zero-md/verify_pilot.sh`, `pillar5-enum-corpus/verify_corpus.sh`.

## Remaining `5` `.sh` Files (Exact External Callers)

1. **Sibling-owned / fenced (`1`)**:
   - `abi-v2-live-e2e/run_abi_v2_live_e2e.sh` (owned by `c_6ff90519f70f2ff8`).
2. **Active executable callers in fenced `scripts/` (`4`)**:
   - `parity-3775/run_parity_3775.sh` (called by `scripts/gs:102` and `selfhost-pure-gs/src/gs_cli.c:374`).
   - `effect-seccomp/build_and_test.sh` (called by `scripts/gs-verify-all.sh:40`).
   - `agent-loop-e2e/build_and_test.sh` (called by `scripts/gs-verify-all.sh:41`).
   - `frame-envelope/test_bpf_sandbox.sh` (called by `scripts/zero-libc-generators/gs_test_zero_node_runner.c:261`).

All zero-caller `.sh` files under `selfhost-pure-gs/gates/` are now **0**. Completing the final cutover requires updating those 4 fenced callers in `scripts/` (and `gs_cli.c`) to invoke pure-GS ELFs directly.
