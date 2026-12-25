# Batch 12 — State, Nonlinear & Event Recurrence Gate (`native_state_nonlin_event_gate.elf`)

Standalone deterministic zero-libc ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, linked against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` only) verifying the pure-logic invariants of:

1. `examples/native-state-recurrence.gs` (`motion`, `position`, `velocity`, `integral_position`, `fibonacci`, domain trap exit `141`).
2. `examples/native-nonlinear-recurrence.gs` (`accumulated6 == n*(n-1)*(2n-1)` cross-checked against `integral_step`, `cascade_result`, domain trap exit `142`).
3. `examples/native-event-recurrence.gs` (`saturated`, `timed` with equality spike at `i == 20`, `charged_sum`, domain trap exit `143`).

Build & verify:
```sh
bash ./build.sh
sh ./verify_parity.sh
sha256sum -c SHA256SUMS
```
