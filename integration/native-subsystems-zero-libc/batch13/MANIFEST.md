# Batch 13: Native Accumulator Repeat, Control Cycle & Wallet Gate (Zero-Libc ELF64)

Standalone deterministic zero-libc x86-64 ELF64 invariant verifier (`native_accum_cycle_wallet_gate.elf`) linked solely against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` (`INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`).

## Covered Contracts
1. `examples/native-accumulator-repeat.gs` — exact nonlinear accumulation identity (`6*(total_after - total_before) == 6*t*i^2 + 6*i*t*(t-1) + t*(t-1)*(2*t-1)`, trap `144`).
2. `examples/native-control-cycle.gs` — `cycle_alt`, `cycle_rot`, and `event_pulse` periodic control laws (trap `145`).
3. `examples/native-wallet.gs` — `debit`, `absolute`, and `checkout` exact integer contracts (trap `146`).

## Build & Verify
```sh
bash ./build.sh
sh ./verify_parity.sh
sha256sum -c SHA256SUMS
```
