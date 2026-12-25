# Batch 11 — Recurrence, Machine Identities & Piecewise Control Gate (`native_recurrence_machine_gate.elf`)

Standalone deterministic zero-libc ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, linked against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` only) verifying the pure-logic invariants of:

1. `examples/native-recurrence.gs` (`square`, `triangle`, `double_triangle`, `huge_triangle`, `captured` libgcc-free `__int128` closed forms, domain trap exit `131`).
2. `examples/native-machine.gs` (`cross`, `sensor`, `mix`, `wrapped_intermediate` exact wide algebraic identities, domain trap exit `132`).
3. `examples/native-machine-control.gs` (`clamp`, `magnitude`, `route`, `affine_threshold`, `equality_threshold`, `exact_wide_comparison`, `high_threshold`, domain trap exit `133`).

Build & verify:
```sh
bash ./build.sh
sh ./verify_parity.sh
sha256sum -c SHA256SUMS
```
