# `selfhost-pure-gs/gates/**/*.sh` Retirement Audit

Progress: **`31 → 26 → 20 → 10` `.sh` files (`-21` retired, `-67.7%`)**.

## Retired in This Commit (`-10`, `code_refs=0`)

- `bundles-110/verify_gate.sh` (71L) — replaced by `bundles_110_suite_gate.elf --selftest / --verify` (`SELFTEST_OK sha256_vectors=2 elf_guard=1 bundles=110`).
- `bundles-110/build.sh` (52L) — C build wrapper for already-built ELF.
- `master-suites-gate/verify_gate.sh` (98L) — replaced by `gs_master_suites_gate.elf --self-test-negative / --root` (`NEG_SELF_TEST PASS 8`).
- `subsystems-gate/verify_gate.sh` (98L) — replaced by `subsystems_suite_gate.elf --self-test-negative / --root` (`NEG_SELF_TEST PASS 8`).
- `parity-3775/build.sh` (48L) — C build wrapper for already-built ELF.
- `zero-md-semantic/build_and_test.sh` (201L) — `cc=0 gsb=0 bpf=0`.
- `frame-abi/build_and_test.sh` (233L) — `cc=0 gsb=0 bpf=0`.
- `frame-abi-apps/build_and_test.sh` (260L) — `cc=0 bpf=0`.
- `frame-envelope/build_and_test.sh` (222L) — `cc=0 bpf=0`.
- `record-views/build_and_test.sh` (164L) — `cc=0 bpf=0`.

## Previously Retired (`-11`)

- In `7d94ead0` (`-6`): `abi-v2-conformance/verify_conformance.sh`, `abi-bindings/verify_abi_bindings.sh`, `pillar5-law-gate/build.sh`, `evolution-engine-gs/build_and_test.sh`, `src-core-gs/build_and_test.sh`, `native-authoring-kernel-v2/build_and_test.sh`.
- In `78ee595e` (`-5`): `pillar5-master-gate.sh`, `pillar5-machine-conformance/verify_machine_conformance.sh`, `pillar5-machine-replay/run_replay_bench.sh`, `pillar5-zero-md/verify_pilot.sh`, `pillar5-enum-corpus/verify_corpus.sh`.

## Remaining `10` `.sh` Files (Exact Blockers)

1. **Sibling-owned / fenced (`1`)**:
   - `abi-v2-live-e2e/run_abi_v2_live_e2e.sh` (owned by `c_6ff90519f70f2ff8`).
2. **Active executable caller (`1`)**:
   - `parity-3775/run_parity_3775.sh` (called by `scripts/gs:102` and `selfhost-pure-gs/src/gs_cli.c:374`).
3. **Live OS seccomp-BPF `prctl` / sandbox harnesses (`8`)**:
   - `effect-seccomp/{build_and_test,verify_all,verify_cli_abi,verify_emit,verify_plan}.sh` (5 files — internal orchestration + live BPF `prctl` tests).
   - `agent-loop-e2e/build_and_test.sh` (live BPF sandbox E2E).
   - `frame-envelope/test_bpf_sandbox.sh` (`cc=2`, live BPF sandbox).
   - `stateful-cap-service/build_and_test.sh` (`cc=2`, live BPF sandbox).

Unblock for the remaining `9` non-fenced `.sh`: lower `fork/execve` + seccomp-BPF self-test primitives into `ABI v2` and update `scripts/gs` / `gs_cli.c` to invoke a pure-GS orchestration binary directly.
