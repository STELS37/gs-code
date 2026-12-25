# `selfhost-pure-gs/gates/**/*.sh` Retirement Audit

Progress: **`31 → 26 → 20` `.sh` files (`-11` retired total across `78ee595e` + this commit)**.

## Retired in This Commit (`-6`, `exact_refs=0`)

- `abi-v2-conformance/verify_conformance.sh` (96L) — absorbed into `pillar5_pure_gate.elf` Suite 5 (`ABI v2` `0x100..0xF00` flags & `u128` pair carry).
- `abi-bindings/verify_abi_bindings.sh` (91L) — absorbed into `pillar5_pure_gate.elf` Suite 10 (`GSE4 v1` targets `1..4` -> `110644..410644`, 8 negative fail-closed cases).
- `pillar5-law-gate/build.sh` (35L) — build wrapper for already-built ELF (`0` callers).
- `evolution-engine-gs/build_and_test.sh` (58L) — `0` callers (`cc=0 gsb=0 bpf=0 net=0`).
- `src-core-gs/build_and_test.sh` (85L) — `0` callers (`cc=0 gsb=0 bpf=0 net=0`).
- `native-authoring-kernel-v2/build_and_test.sh` (58L) — `0` callers.

## Previously Retired in `78ee595e` (`-5`)

- `pillar5-master-gate.sh` (186L)
- `pillar5-machine-conformance/verify_machine_conformance.sh` (163L)
- `pillar5-machine-replay/run_replay_bench.sh` (38L)
- `pillar5-zero-md/verify_pilot.sh` (112L)
- `pillar5-enum-corpus/verify_corpus.sh` (103L)

## Remaining `20` `.sh` Files (Blockers)

1. **Sibling-owned / fenced (`1`)**:
   - `abi-v2-live-e2e/run_abi_v2_live_e2e.sh` (owned by `c_6ff90519f70f2ff8`).
2. **Active cross-repo CLI / manifest / doc callers (`19`)**:
   - `parity-3775/run_parity_3775.sh` (referenced by `scripts/gs`, `gs_cli.c`, `MANIFEST.md`), `parity-3775/build.sh` (`cc=1` live compile).
   - `bundles-110/build.sh` (`cc=1`), `bundles-110/verify_gate.sh` (9 refs).
   - `master-suites-gate/verify_gate.sh` (`cc=1`, 9 refs), `subsystems-gate/verify_gate.sh` (`cc=1`, 9 refs).
   - `effect-seccomp/{build_and_test,verify_all,verify_cli_abi,verify_emit,verify_plan}.sh` (live seccomp-BPF `prctl` + `gs-build.sh` orchestration; 1–27 refs).
   - `agent-loop-e2e/build_and_test.sh` (live BPF sandbox E2E, 27 refs).
   - `frame-abi/build_and_test.sh` (27 refs), `frame-abi-apps/build_and_test.sh` (`gs-build.sh`, 27 refs).
   - `frame-envelope/build_and_test.sh` (`gs-build.sh`, 27 refs), `frame-envelope/test_bpf_sandbox.sh` (`cc=2`, live BPF sandbox, `exact_refs=1`).
   - `record-views/build_and_test.sh` (`gs-build.sh`, 27 refs).
   - `stateful-cap-service/build_and_test.sh` (`cc=2`, live BPF sandbox, 27 refs).
   - `zero-md-semantic/build_and_test.sh` (26 refs).

Unblock for the remaining `19`: replace `fork/execve` + `gs-build.sh` invocation inside `scripts/gs` / CI manifests with a pure-GS orchestration binary once `ABI v2` `execve` + `seccomp` self-test primitives land.
