# Batch 18: GreenChat Wallet, Exchange & DAO Governance Apps Gate (Zero-Libc ELF64)

Standalone deterministic zero-libc x86-64 ELF64 invariant verifier (`native_gc_apps_gate.elf`) linked solely against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` (`INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`).

## Covered Contracts
1. `examples/greenchat-native-wallet-app.gs` — `release_escrow` / `refund_escrow` conservation (trap `159`).
2. `examples/greenchat-native-exchange-app.gs` — `fill_order` conservation & circuit breaker (trap `160`).
3. `examples/greenchat-native-governance-app.gs` — `update_fee_bps` (`5..200`), `execute_proposal`, and quorum checks (trap `161`).

## Build & Verify
```sh
bash ./build.sh
sh ./verify_parity.sh
sha256sum -c SHA256SUMS
```
