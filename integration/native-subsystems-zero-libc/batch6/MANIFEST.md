# Batch 6 — GreenChat Native Settlement, Channels Relations & Risk Scoring (`native_greenchat_analytics_gate.elf`)

Standalone deterministic zero-libc ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, linked against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` only) verifying the pure-logic invariants of:

1. `examples/greenchat-native-settlement-physical.gs` (`apply_settlement` cell kernel, `count = 1024`, wrapping `word32` balance update + audit snapshot, bounds trap exit `81`).
2. `examples/greenchat-native-channels-relations.gs` (`active_members`, `admin_counts`, `channel_traffic`, `escrow_channel_stats`, `escrow_traffic`, `governed_channels` relational predicates and joins, domain trap exit `82`).
3. `examples/greenchat-native-risk-scoring.gs` (tensor graph shape checks + Q16.16 `relu * temperature` kernel, negative temperature / shape trap exit `83`).

Build & verify:
```sh
bash ./build.sh
sh ./verify_parity.sh
sha256sum -c SHA256SUMS
```
