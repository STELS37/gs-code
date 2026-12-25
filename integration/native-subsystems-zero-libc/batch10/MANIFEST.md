# Batch 10 — Scalar Command, Coupled Vector Fold & Visual Repair Gate (`native_cmd_vecfold_repair_gate.elf`)

Standalone deterministic zero-libc ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, linked against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` only) verifying the pure-logic invariants of:

1. `examples/native-command.gs` (`answer()->42`, `identity(x)`, `clamp(x)`).
2. `examples/native-vector-fold.gs` (`packed`, `accumulated`, `transform`, `last` coupled 2-element vector folds with checked `__int128` arithmetic, trap exit `122`).
3. `examples/native-visual-repair.gs` (non-overlapping overlay repair witness `w1 + gap + w2 <= viewport_w` with `w1, w2 >= 400`, trap exit `123`).

Build & verify:
```sh
bash ./build.sh
sh ./verify_parity.sh
sha256sum -c SHA256SUMS
```
