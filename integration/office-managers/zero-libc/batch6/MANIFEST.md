# Office Managers OS — Zero-Libc Policy Gate Engine Batch 6 (`om_batch6_policy_gate.elf`)

Standalone static zero-libc x86-64 ELF64 replacement for 3 pure-logic policy verification suites (13 entrypoints):
- `ati-publication-lifecycle.gs` (`verify-ati-publication-lifecycle.mjs`): `apl_status_control_class`, `apl_case_control_merge`, `apl_publication_active`, `apl_target_desired_state`, `apl_provider_state_transition`
- `email-semantic-fence.gs` (`verify-email-semantic-fence.mjs`): `esf_confirmed_reclaim_eligible`, `esf_stale_prepared_recoverable`, `esf_reply_scope_class`, `esf_claim_decision`, `esf_descriptor_mode`
- `tender-deadline-watchdog.gs` (`verify-tender-deadline-watchdog.mjs`): `watchdog_stage`, `watchdog_severity`, `watchdog_flags`

## Properties
- Links `/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` directly via `ld -static --no-dynamic-linker -s -nostdlib -e _start`.
- Invariants: `DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `env -i PATH=""`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
- ABI: `argv[1]` selects the entrypoint (or `--list`), stdin takes packed `int64_le len` + `int32_le[]`, stdout returns `int64_le` (`-1` fail-closed on empty/short/malformed/OOB input).
- Rebuild & verify: `sh build.sh && python3 verify_parity.py && sha256sum -c SHA256SUMS`.
