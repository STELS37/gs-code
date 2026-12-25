# Office Managers Integration — Zero-Libc ELF64 Batch 11

Standalone deterministic zero-libc ELF64 policy gate (`om_batch11_policy_gate.elf`) linking `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s`.

## Covered Modules (13 entrypoints)
1. **client-request-capacity** (3): `capacity_validate_offer_code`, `capacity_validate_window_code`, `capacity_check_reservation_code`
2. **carrier-dialogue-policy** (6): `cd_question_topic_satisfied`, `cd_prepayment_per_covered_trip_x100`, `cd_total_trips_from_fleet_plan`, `cd_total_trips_status`, `cd_implications_mask`, `cd_cross_channel_blocks_outbound`
3. **customer-counteroffer-policy** (4): `counteroffer_policy_enabled`, `counteroffer_delivery_code`, `counteroffer_can_proceed`, `counteroffer_flags`

## ABI
- `argv[1]`: entrypoint name or `--list`
- `stdin`: `int64_le len` + `len * int32_le args` (max buffer 256 B, max `len <= 60`)
- `stdout`: `int64_le` result (`-1` fail-closed on empty/short/malformed/OOB input)
- Exit code: `0` on evaluated decision, `2` on bad CLI / unknown entrypoint

## Verification
- `./build.sh` (deterministic build, `INTERP=0 DYN_SEC=0 NEEDED=0`, `SHA256SUMS`)
- `python3 ./verify_parity.py` (parity + fail-closed negative tests under `env -i PATH=""`)
