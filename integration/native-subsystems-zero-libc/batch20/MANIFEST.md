# Batch 20: Native DNS, HTTP Service & WebSocket Policy Gate (Zero-Libc ELF64)

Standalone deterministic zero-libc x86-64 ELF64 invariant verifier (`native_proto_routes_gate.elf`) linked solely against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` (`INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`).

## Covered Contracts
1. `examples/native-dns.gs` — IPv4/IPv6 query family -> DNS qtype (`1` / `28`, trap `165`).
2. `examples/native-http-service.gs` — exact method/target routing (`GET|HEAD /health`, `POST /echo`, `GET|HEAD /`, `404`).
3. `examples/native-websocket.gs` — magic `1196644179` (`2002`), event dispatch (`9->10`, `0/10->204`), and op bounds `0..6` (trap `167`).

## Build & Verify
```sh
bash ./build.sh
sh ./verify_parity.sh
sha256sum -c SHA256SUMS
```
