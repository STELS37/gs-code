# Office Managers OS — Zero-Libc Policy Gate Engine Batch 5 (`om_batch5_policy_gate.elf`)

Standalone static zero-libc x86-64 ELF64 replacement for 3 pure-logic policy verification suites (11 entrypoints):
- `tender-etp-pin-audit.gs` (`verify-tender-etp-pin-audit.mjs`): `etp_pin_status`, `etp_pin_resolution`, `etp_pin_safe_to_rebaseline`
- `logistics-dialogue-state.gs` (`verify-logistics-dialogue-state.mjs`): `lc_schema_current`, `lc_negotiation_merge`, `lc_dialogue_strategy`, `lc_pending_question_count`, `lc_cold_messenger_gate`
- `tender-provider-reachability.gs` (`verify-tender-provider-reachability.mjs`): `reachability_is_silent`, `reachability_outage_verdict`, `reachability_outage_attempts`

## Properties
- Links `/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` directly via `ld -static --no-dynamic-linker -s -nostdlib -e _start`.
- Invariants: `DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `env -i PATH=""`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
- ABI: `argv[1]` selects the entrypoint (or `--list`), stdin takes packed `int64_le len` + `int32_le[]`, stdout returns `int64_le` (`-1` fail-closed on empty/short/malformed/OOB input).
- Rebuild & verify: `sh build.sh && python3 verify_parity.py && sha256sum -c SHA256SUMS`.
