# Batch 15: Native Ledger App, Synthesis & Keyed App Gate (Zero-Libc ELF64)

Standalone deterministic zero-libc x86-64 ELF64 invariant verifier (`native_ledger_synth_keyed_gate.elf`) linked solely against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` (`INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`).

## Covered Contracts
1. `examples/native-ledger-app.gs` — `transfer` conservation and `total` / `available` views (trap `150`).
2. `examples/native-ledger-synthesis.gs` — synthesized `transfer` over defaults (`120000`/`80000`) and `prefer` layout weights (`12`/`6`/`4`, trap `151`).
3. `examples/native-keyed-app.gs` — `select` precondition/monotonicity and `2 * identity.right == frame.width - 12` (trap `152`).

## Build & Verify
```sh
bash ./build.sh
sh ./verify_parity.sh
sha256sum -c SHA256SUMS
```
