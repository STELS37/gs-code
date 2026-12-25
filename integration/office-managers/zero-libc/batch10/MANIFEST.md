# Office Managers Integration — Zero-Libc ELF64 Batch 10

Standalone deterministic zero-libc ELF64 policy gate (`om_batch10_policy_gate.elf`) linking `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s`.

## Covered Modules (10 entrypoints)
1. **tender-offer-authority** (3): `tender_check_price_code`, `tender_validate_send_code`, `tender_expiry_code`
2. **tender-price-guard** (4): `price_guard_buy_offer_mask`, `price_guard_scope_status`, `price_guard_scope_floor_x100`, `price_guard_exposure_x100`
3. **commercial-hold-revalidation** (3): `hold_reval_candidate`, `hold_reval_flags`, `hold_reval_reason_count`

## ABI
- `argv[1]`: entrypoint name or `--list`
- `stdin`: `int64_le len` + `len * int32_le args` (max buffer 256 B, max `len <= 60`)
- `stdout`: `int64_le` result (`-1` fail-closed on empty/short/malformed/OOB input)
- Exit code: `0` on evaluated decision, `2` on bad CLI / unknown entrypoint

## Verification
- `./build.sh` (deterministic build, `INTERP=0 DYN_SEC=0 NEEDED=0`, `SHA256SUMS`)
- `python3 ./verify_parity.py` (parity + fail-closed negative tests under `env -i PATH=""`)
