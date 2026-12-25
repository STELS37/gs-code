# Batch 14: Native Ledger Suite Gate (Zero-Libc ELF64)

Standalone deterministic zero-libc x86-64 ELF64 invariant verifier (`native_ledger_suite_gate.elf`) linked solely against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` (`INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`).

## Covered Contracts
1. `examples/native-ledger-state.gs` — atomic `transfer`, `swap`, `frozen` preconditions, and conservation law (trap `147`).
2. `examples/native-ledger-flow.gs` — `5 * route.width == 3 * frame.width - 64` layout invariant (trap `148`).
3. `examples/native-ledger-repeat.gs` — closed-form counted `transfer_many` including trillion-scale transfers (trap `149`).

## Build & Verify
```sh
bash ./build.sh
sh ./verify_parity.sh
sha256sum -c SHA256SUMS
```
