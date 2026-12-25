# Batch 7 — Accumulator, Order Booking & Affine Fold Gate (`native_accum_order_affine_gate.elf`)

Standalone deterministic zero-libc ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, linked against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` only) verifying the pure-logic invariants of:

1. `examples/native-accumulator-component.gs` (`accumulate()` nonlinear recurrence `total += index*index`, `index++`, cross-checked against `n*(n+1)*(2n+1)/6`, trap exit `91`).
2. `examples/native-order-component.gs` (`book(amount)` preconditions, non-negativity, conservation `after.available + after.booked == before.available + before.booked`, trap exit `92`).
3. `examples/native-affine-fold.gs` (`pack`, `transform`, `power` non-commutative folds with checked `__int128` arithmetic, trap exit `93`).

Build & verify:
```sh
bash ./build.sh
sh ./verify_parity.sh
sha256sum -c SHA256SUMS
```
