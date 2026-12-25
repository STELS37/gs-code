# Office Managers Integration — Zero-Libc ELF64 Batch 12

Standalone deterministic zero-libc ELF64 policy gate (`om_batch12_policy_gate.elf`) linking `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s`.

## Covered Modules (16 entrypoints)
1. **execution-order-contract** (3): `client_price_sourcing_code`, `job_business_scope_code`, `execution_order_admission_code`
2. **manager-case-policy** (8): `mcm_priority_level`, `mcm_wip_limit_clamp`, `mcm_account_action`, `mcm_case_blocked`, `mcm_verified_terminal`, `mcm_cancelled_by_management`, `mcm_external_control_decision`, `mcm_compare_queue_blockers`
3. **commercial-guard** (5): `cg_economic_floor_x100`, `cg_contribution_check`, `cg_contribution_shortfall_x100`, `cg_max_execution_basis_x100`, `cg_protected_floor_x100`

## ABI
- `argv[1]`: entrypoint name or `--list`
- `stdin`: `int64_le len` + `len * int32_le args` (max buffer 256 B, max `len <= 60`)
- `stdout`: `int64_le` result (`-1` fail-closed on empty/short/malformed/OOB; `-2` for `mcm_compare_queue_blockers` invalid input)
- Exit code: `0` on evaluated decision, `2` on bad CLI / unknown entrypoint

## Verification
- `./build.sh` (deterministic build, `INTERP=0 DYN_SEC=0 NEEDED=0`, `SHA256SUMS`)
- `python3 ./verify_parity.py` (parity + fail-closed negative tests under `env -i PATH=""`)
