# Office Managers Integration — Zero-Libc ELF64 Batch 9

Standalone deterministic zero-libc ELF64 policy gate (`om_batch9_policy_gate.elf`) linking `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s`.

## Covered Modules (12 entrypoints)
1. **tender-demand-qualification** (4): `qual_lot_normalize_status`, `qual_consistency`, `qual_effective_status`, `qual_needs_followup`
2. **stage-guard** (3): `shadow_prereq_mask`, `post_g5_blocker_mask`, `stage_guard_mode`
3. **workstream-control-policy** (5): `wsc_clamp_limit`, `wsc_publish_valid`, `wsc_effective_state`, `wsc_verify_action`, `wsc_verify_cancel`

## ABI
- `argv[1]`: entrypoint name or `--list`
- `stdin`: `int64_le len` + `len * int32_le args` (max buffer 256 B, max `len <= 60`)
- `stdout`: `int64_le` result (`-1` fail-closed on empty/short/malformed/OOB input)
- Exit code: `0` on evaluated decision, `2` on bad CLI / unknown entrypoint

## Verification
- `./build.sh` (deterministic build, `INTERP=0 DYN_SEC=0 NEEDED=0`, `SHA256SUMS`)
- `python3 ./verify_parity.py` (parity + fail-closed negative tests under `env -i PATH=""`)
