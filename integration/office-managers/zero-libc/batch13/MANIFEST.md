# Office Managers Integration — Zero-Libc ELF64 Batch 13

Standalone deterministic zero-libc ELF64 policy gate (`om_batch13_policy_gate.elf`) linking `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s`.

## Covered Modules (15 entrypoints)
1. **bank-economic-policy** (6): `bank_fit_classify`, `bank_priority_delta`, `bank_unknown_gate_mask`, `bank_app_fit_classify`, `bank_app_priority_delta`, `bank_locked_balance_fit`
2. **commercial-cargo-risk** (5): `cargo_risk_status_code`, `cargo_risk_multiplier_x10000`, `cargo_risk_premium_rub`, `cargo_risk_adjusted_rub`, `cargo_risk_protected_rub`
3. **commercial-financing** (4): `financing_status_code`, `financing_factor_ppm`, `financing_cost_rub`, `financing_total_rub`

## ABI
- `argv[1]`: entrypoint name or `--list`
- `stdin`: `int64_le len` + `len * int32_le args` (max buffer 256 B, max `len <= 60`)
- `stdout`: `int64_le` result (`-1` fail-closed on empty/short/malformed/OOB; `-2` for `bank_unknown_gate_mask` when `cls >= 2`)
- Exit code: `0` on evaluated decision, `2` on bad CLI / unknown entrypoint

## Verification
- `./build.sh` (deterministic build, `INTERP=0 DYN_SEC=0 NEEDED=0`, `SHA256SUMS`)
- `python3 ./verify_parity.py` (parity + fail-closed negative tests under `env -i PATH=""`)
