# Office Managers OS — Zero-Libc Policy Gate Engine Batch 4 (`om_batch4_policy_gate.elf`)

Standalone static zero-libc x86-64 ELF64 replacement for 3 pure-logic policy verification suites (12 entrypoints):
- `tender-session-alert.gs` (`verify-tender-session-alert.mjs`): `session_alert_decision`, `session_alert_severity`, `session_alert_retry_minutes`, `session_alert_flags`
- `email-pool-capacity.gs` (`verify-email-pool-capacity.mjs`): `epc_effective_cap_1`, `epc_effective_cap_3`, `epc_effective_cap_stage`, `epc_window_hours`, `epc_remaining_hourly_headroom`
- `tender-tariff-revenue.gs` (`verify-tender-tariff-revenue.mjs`): `tariff_check_pair`, `tariff_cliff_drop_x100`, `tariff_cliff_drop_bp`

## Properties
- Links `/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` directly via `ld -static --no-dynamic-linker -s -nostdlib -e _start`.
- Invariants: `DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `env -i PATH=""`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
- ABI: `argv[1]` selects the entrypoint (or `--list`), stdin takes packed `int64_le len` + `int32_le[]`, stdout returns `int64_le` (`-1` fail-closed on empty/short/malformed/OOB input).
- Rebuild & verify: `sh build.sh && python3 verify_parity.py && sha256sum -c SHA256SUMS`.
