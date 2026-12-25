# `native-subsystems-zero-libc/batch5`

Standalone zero-libc static x86-64 ELF64 invariant verifier (`native_compose_components_gate.elf`) covering the 3-component GreenChat native `compose;` stack under `examples/`.

## Covered Contracts

1. **`examples/greenchat-native-escrow-component.gs`** (`--escrow-lock-deal`, `exit 71`)
2. **`examples/greenchat-native-treasury-component.gs`** (`--treasury-allocate`, exact `__int128` conservation, `exit 72`)
3. **`examples/greenchat-native-wallet-component.gs`** (`--wallet-withdraw` `exit 73`, `--wallet-top-up` `exit 74`, overflow-safe `__int128`)
4. **Built-in selftest (`--selftest`)** — 20 positive + negative fail-closed checks emitting `{"ok":true,"passed":20,"failed":0}`.

## Build & Verify

- `bash integration/native-subsystems-zero-libc/batch5/build.sh`
- `sh integration/native-subsystems-zero-libc/batch5/verify_parity.sh`
- `(cd integration/native-subsystems-zero-libc/batch5 && sha256sum -c SHA256SUMS)`
