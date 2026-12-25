# Batch 19: GreenChat Compose, Escrow Chat & Notifications Gate (Zero-Libc ELF64)

Standalone deterministic zero-libc x86-64 ELF64 invariant verifier (`native_gc_compose_chat_gate.elf`) linked solely against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` (`INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`). Closes all `greenchat-native-*.gs` examples.

## Covered Contracts
1. `examples/greenchat-native-commerce-compose.gs` & `examples/greenchat-native-full-compose.gs` — atomic `fund_deal` / `top_up_and_fund` (trap `162`).
2. `examples/greenchat-native-escrow-chat-app.gs` — `send_message` quota `<= 60` and `resolve_dispute_split` conservation (trap `163`).
3. `examples/greenchat-native-notifications-app.gs` — `deliver_batch` hourly quota `10..500` (trap `164`).

## Build & Verify
```sh
bash ./build.sh
sh ./verify_parity.sh
sha256sum -c SHA256SUMS
```
