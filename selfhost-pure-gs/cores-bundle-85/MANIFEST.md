# Pure-GS Staging Bundle 85 (`bundle-85`)

Compiler: `stack101-s3-unblock/gen4` (`env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`, zero-libc static ELF64).

## Included Cores (3/3)

1. **`next-253`** — `native-path.mjs` (`eff7e162d624cf9b5151929c7994be1a1da688045ecac70eabf464792c654c28`)
   - `src/gs_native_path_core.gs`: `1,364 B`, mode `0644`, SHA-256 `6397ac0235419a6f73e9dea74dd7100b8d091411c60cb33e992752facc0c30b4`
   - `bin/gs_native_path_core.elf`: `5,200 B`, mode `0755`, SHA-256 `8094306fd2df2588ed5f8205ace87b10c902ca39a1976328d37ce82ef7993231`

2. **`next-254`** — `native-decision.mjs` (`7cb8742e8feeea3299f783ca82ab4af323e49a77a3a5c1f29eaddeb9f1a5b18d`)
   - `src/gs_native_decision_core.gs`: `1,400 B`, mode `0644`, SHA-256 `079a0a2c35a503b9c0d4149c4b0429ca6303afc7b6fa4c492134b46484111bcc`
   - `bin/gs_native_decision_core.elf`: `4,768 B`, mode `0755`, SHA-256 `415ec31d828621a5f93a06eab48aeb0adebd567275018b8ab9891c025e7a7e4b`

3. **`next-255`** — `native-proof-space.mjs` (`f24fa9d64e55cb952f0a1108c1016c2633ab002e87b03db3470f0e403c251ae5`)
   - `src/gs_proof_space_core.gs`: `2,834 B`, mode `0644`, SHA-256 `d3fe05a6d876340de3989d5358cc4fe60dd7df62d1e4110e2605a79a63f255c5`
   - `bin/gs_proof_space_core.elf`: `7,472 B`, mode `0755`, SHA-256 `31dea394e4ec63e651b7ff5ecf8ddb1bdc37434ace0183b8d3ec9db006d3d5d2`

## Totals & Invariants

- `.gs` total: `5,598 B` (3 files)
- ELF64 total: `17,440 B` (3 files)
- `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
- Gate runner: zero-Python `verify_all_3.sh` using `gs_bundle_gate.elf` and `gs_verify_all_3.elf`
