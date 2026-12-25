# GS Code VS Code Zero-Libc ELF64 Suite

Standalone deterministic static x86-64 ELF64 helpers extracted from `integration/vscode/` (`extension.cjs`, `test-live-model.cjs`, `test-host.cjs`). Every binary builds reproducibly (`DET=true`), has zero dynamic dependencies (`INTERP=0 DYNAMIC=0 NEEDED=0`), runs cleanly under `env -i PATH=""`, and contains zero `.js`/`.mjs`/`.mcpbackup*` files.

## Binaries

| Binary | Source | Size | SHA-256 | Runtime Modules | Origin/Main Commit | Selftest | Parity |
|---|---|---:|---|---|---|---|---|
| `gs_vscode_view_guard.elf` | `integration/vscode/extension.cjs` | `14,096 B` | `14b8841d2a90023308bb673b989c3e2667f6f2af7080ff81a61dc78be3ccbd52` | `gs_rt_{arena,fs,json,crypto}.s` | `93858a6` | `12/12` | `27/27` |
| `gs_vscode_translation_gate.elf` | `integration/vscode/test-live-model.cjs` | `14,096 B` | `16414e93777aee5a4e02fa54ca40d440cdff6f087763740e7312c11c0b633d45` | `gs_rt_{arena,fs,json,crypto}.s` | `72ebf7d` | `10/10` | `21/21` |
| `gs_vscode_host_contract.elf` | `integration/vscode/test-host.cjs` | `9,744 B` | `5b39cebd67c9368216effcd73e930f5f51fbec57795a471b711f477a0b0fb4ad` | none (pure syscalls) | `a39093d` | `10/10` | `28/28` |

## Combined Coverage

- Total ELF64 binaries: `3` (`37,936 B` combined)
- Built-in selftests: `32/32` PASS (`env -i PATH=""`)
- Parity & negative fail-closed checks: `76/76` PASS (`27 + 21 + 28`)
- Integrity manifest: `SHA256SUMS` (`12/12 OK` for source/build/verify/binary triples)

## Commands

- Run unified verification: `./verify_all.sh`
- Rebuild deterministically: `./build.sh`, `./build_translation_gate.sh`, `./build_host_contract.sh`
