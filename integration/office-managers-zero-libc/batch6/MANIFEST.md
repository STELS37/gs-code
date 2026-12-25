# Office Managers Policy Verifiers — Zero-Libc ELF64 Batch 6

Standalone zero-libc x86-64 ELF64 replacements under `integration/office-managers-zero-libc/batch6/`.

## Migrated Harnesses

1. **`verify_contract_indexation.elf`** (replaces `integration/office-managers/verify-contract-indexation.mjs`, `13,894 B`)
   - Source: `verify_contract_indexation.c`
   - Coverage: 5 resource-basket ratio/floor/cap vectors + 12 fail-closed guards = `17/17` built-in checks (`--eval status|factor|change|amount`)
2. **`verify_customer_qualification.elf`** (replaces `integration/office-managers/verify-customer-qualification.mjs`, `13,862 B`)
   - Source: `verify_customer_qualification.c`
   - Coverage: 14 admission/eligibility/scope/flags vectors + 8 fail-closed guards = `22/22` built-in checks (`--eval admission|eligible|scope|flags`)
3. **`verify_manager_outreach_guard.elf`** (replaces `integration/office-managers/verify-manager-outreach-guard.mjs`, `13,338 B`)
   - Source: `verify_manager_outreach_guard.c`
   - Coverage: 12 transition + 7 prepare + 8 canonical-path vectors + 8 fail-closed guards = `35/35` built-in checks (`--eval trans|prep|path`)

All link `../../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s` (`-static --no-dynamic-linker -s -nostdlib -e _start`) with `INTERP=0 DYN_SEC=0 NEEDED=0`, `DET=true`, `env -i PATH=""`, strict JSON output, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, and `SHA256SUMS OK`.
