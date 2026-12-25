# `native-subsystems-zero-libc/batch4`

Standalone zero-libc static x86-64 ELF64 invariant verifier (`native_examples_contracts_gate.elf`) covering 3 uncovered `examples/*.gs` pure-logic contract modules (`integration/vscode/` already covered by `integration/vscode-zero-libc/`).

## Covered Contracts

1. **`examples/greenchat-native-core.gs`** & **`examples/greenchat-native-fees.gs`** — `--tier-fee`, `--escrow-conserve` (exact `__int128` bps conservation, `exit 61`), `--safe-fill` (`exit 62`), `--escrow-auth` (`exit 63`), `--slippage` (`exit 64`).
2. **`examples/native-commerce.gs`** — `--settle-invariant` (exact `__int128` balance/savings + booked conservation, `exit 65`).
3. **Built-in selftest (`--selftest`)** — 20 positive + negative fail-closed checks emitting `{"ok":true,"passed":20,"failed":0}`.

## Build & Verify

- `bash integration/native-subsystems-zero-libc/batch4/build.sh`
- `sh integration/native-subsystems-zero-libc/batch4/verify_parity.sh`
- `(cd integration/native-subsystems-zero-libc/batch4 && sha256sum -c SHA256SUMS)`
