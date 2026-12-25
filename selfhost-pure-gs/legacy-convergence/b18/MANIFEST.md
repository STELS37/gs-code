# Legacy Convergence Batch 18 (`b18`)

Deterministic standalone zero-libc ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b18/`, linking `selfhost-pure-gs/runtime/gs_rt_*.s`, built and verified inside isolated worktree off `origin/main` (`041e0949`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | CLI |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_native_contract_compat.elf` | `src/native-contract-compat.mjs` | `8808` | `7226870d1c99d0ccc89af808d1600e496276e94b3b66276912d8ce2848c19ab8` | `True` | `0 / 0 / 0` | `<status-interface-changed\|reason-removed\|reason-sig-changed\|same <a> <b>\|is-status <s>>` |
| `bin/gs_native_crypto.elf` | `src/native-crypto.mjs` | `8808` | `6712f45ec52e9ac8017569f9f2208b4dcc273085d6760fefee491a131b70bad7` | `True` | `0 / 0 / 0` | `<sha256-block-bytes\|sha256-hash-bytes\|keccak-rate <p>\|keccak-digest <p>\|keccak-suffix <p>>` |
| `bin/gs_native_curve.elf` | `src/native-curve.mjs` | `8752` | `eab5ef13d6932062b50ad11c32e3c65a4ca366dbadc5d2b34c957f0558541b00` | `True` | `0 / 0 / 0` | `<eps\|unit\|affine-den\|abs <n>\|round <n> <d>\|same <x1> <y1> <x2> <y2>>` |

## Verification Summary

- Batch 18 total size: `26,368 B` (`8,808 + 8,808 + 8,752`)
- `SHA256SUMS`: `3/3 OK`
- Differential parity & fail-closed negative tests (`env -i PATH=""`): `GS_LC_B18_PARITY=49/49 FAIL=0`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`

## Cumulative Progress (Batches 1–18)

- Landed ELF64 replacements: `54` (`51 + 3`)
- Cumulative size: `639,880 B` (`613,512 + 26,368`)
- Combined parity tests: `758/758 PASS` (`709 + 49`)
