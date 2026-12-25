# Batch 9 — Physical Aliasing, Indexed Views & Submillisecond Deadline Gate (`native_physical_deadline_gate.elf`)

Standalone deterministic zero-libc ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, linked against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` only) verifying the pure-logic invariants of:

1. `examples/native-physical.gs` (`update(x, y)->word32`, `counter`/`mirror` aliasing, wrapping `scratch`, observable `tx` sequence `[65, 65, 66]`, range trap exit `111`).
2. `examples/native-physical-indexed.gs` (`indexed_update(i:index(512), j:index(512), x)->word32`, overlapping `data`/`tail` views, aliasing `i == j` vs disjoint `i != j`, bounds trap exit `112`).
3. `examples/native-deadline.gs` (`deadline_decide` submillisecond exactness rule and `deadline_lease` expiration check, domain trap exit `113`).

Build & verify:
```sh
bash ./build.sh
sh ./verify_parity.sh
sha256sum -c SHA256SUMS
```
