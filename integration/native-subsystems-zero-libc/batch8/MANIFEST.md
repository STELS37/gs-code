# Batch 8 — Physical Batch, Lifetime Reuse & Posting Contract Gate (`native_physical_posting_gate.elf`)

Standalone deterministic zero-libc ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, linked against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` only) verifying the pure-logic invariants of:

1. `examples/native-physical-batch.gs` (`increment(i:index(1024), delta)->word32`, wrapping `counters` update, bounds trap exit `101`).
2. `examples/native-physical-lifetime.gs` (`reuse(i, j, x)->word32`, shared arena `count = 2048`, aliasing `i == j` vs disjoint `i != j`, bounds trap exit `102`).
3. `examples/native-posting.gs` (`can_post(confirmed, bid, offer)` preconditions `bid >= 0 && offer > 0` and postconditions, trap exit `103`).

Build & verify:
```sh
bash ./build.sh
sh ./verify_parity.sh
sha256sum -c SHA256SUMS
```
