# GS Code Minimal Bootstrap Supply-Chain Bundle

Only **7** tracked `.elf` files exist in Git (all zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, deterministic, `<1 MiB` total).
Derived `.elf` artifacts are built on demand into `.gs-cache/cas/<sha256>` and never committed.

| Artifact | Bytes | SHA-256 | Role |
|---|---:|---|---|
| `bootstrap/gs-seed.x86_64.elf` | `118064 B` | `d9e4293a1e7357398c79b02c52149db9bf42e61a05a5cc1a506155d011d54104` | `gs multicall v24` seed |
| `bootstrap/stages/gs_launcher_p2.elf` | `79069 B` | `5867847aa59288e4f1f06ad4a1e64093f84aecadbf8c8676301292b7ce804747` | stage |
| `bootstrap/stages/native-record-elf-linker-linux.elf` | `171071 B` | `2a7d804cfd6f9f80d7f74ab4ad6531d664f6063a831247cd11612dcbbf9caef3` | stage |
| `bootstrap/stages/native-record-emitter-linux.elf` | `103535 B` | `99ac7e463f8827bd4d80db21af912302da41081577352c292d11fe2bcb2e0d92` | stage |
| `bootstrap/stages/native-record-projector-linux.elf` | `105263 B` | `0c9ca2b490180199735090ca244afa3e8f1d4a898a693cf9fac7b3e59a29e3ca` | stage |
| `bootstrap/stages/native-source-inventory-builder-linux.elf` | `107471 B` | `c73c845402743d9b7cfb3539cf770467639e467c812c32c96394ecd3a60e67f5` | stage |
| `bootstrap/stages/native-source-inventory-resolver-linux.elf` | `48847 B` | `06c29c798ea1d47825fd40db2e5a4681ca7153a46f1ed058226a9be4f8d75bf8` | stage |

**Total tracked ELF bytes:** `711,912 B` (`716.13 KiB`, `<1 MiB`, headroom `336,664 B`, `headroom_warn=false`).

## Verification (`env -i PATH=""`)
- `./bootstrap/gs-seed.x86_64.elf doctor .`
- `./bootstrap/gs-seed.x86_64.elf supply-chain-verify --json --strict-headroom .`
- `./bootstrap/gs-seed.x86_64.elf selftest`
- `./bootstrap/gs-seed.x86_64.elf fixed-point`

## Supply-Chain & `--json` Contract Notes (MP-Activation-16)
- `bootstrap/gs-seed.x86_64.elf.sha256` (1/1) and `bootstrap/stages/SHA256SUMS` (6/6) are verified authoritative and green.
- `selfhost-pure-gs/runtime/SHA256SUMS` was reconciled in MP-Activation-17 (evicted `.elf` entries pruned, changed tracked runtime files re-hashed; `sha256sum -c` 100% OK).
- `gs multicall v24` emits strict valid JSON (`ctrl=false`, properly escaped quotes/backslashes) across `doctor`, `supply-chain-verify`, `cache-stats`, `cache-gc`, `pins-list`, `pins-prune`, `receipts-verify-all`, `activate`, and `rollback` under `env -i PATH=""`.
- Default-path subcommands (`cache-stats`, `cache-gc`, `pins-list`, `pins-prune`) default to `.gs-cache/cas` or `.gs-cache/pins` (`rc=0`); `receipts-verify-all <missing>` returns `PASS` with `total=0` per selftest contract.
- `scripts/gs` forwards `"$@"` directly to `bootstrap/gs-seed.x86_64.elf supply-chain-verify`, supporting opt-in `--strict-headroom` (fail-closed when `headroom_bytes < 131072`).

## Doctor & Manifest Audit (MP-Activation-18)
- `cmd_doctor` delegates supply-chain verification to `cmd_supply_chain_verify`, which checks `bootstrap/gs-seed.x86_64.elf.sha256` (1/1) and `bootstrap/stages/SHA256SUMS` (6/6) plus the `<1 MiB` total bundle cap.
- `selfhost-pure-gs/runtime/SHA256SUMS` (39/39 OK) is not yet checked by `doctor` / `supply-chain-verify`; planned as an optional/strict manifest check in a future `gs multicall v24`.

## `--verify-runtime` Tamper Audit (MP-Activation-20)
- Verified `sc_verify_runtime_sums()` has no bug: the earlier `runtime_fail=16` in `/tmp` occurred because the test copy omitted `selfhost-pure-gs/src/` (15 `../src/gs_rt_p*_selftest.gs` manifest entries + 1 tampered `build_and_test.sh`).
- With both `selfhost-pure-gs/runtime/` and `selfhost-pure-gs/src/` present, a 1-file tamper yields exact `rc=1`, `code="RUNTIME_SUMS_FAIL"`, `runtime_ok=38`, `runtime_fail=1`.
- All 27/27 `--json` control-plane checks (including `--verify-runtime` pos/neg) pass strict JSON validation under `env -i PATH=""`.
