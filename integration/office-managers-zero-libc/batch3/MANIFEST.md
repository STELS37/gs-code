# Office Managers Policy Verifiers — Zero-Libc ELF64 Batch 3

Standalone zero-libc x86-64 ELF64 replacements under `integration/office-managers-zero-libc/batch3/`.

## Migrated Harnesses

1. **`verify_resource_price_snapshot.elf`** (replaces `integration/office-managers/verify-resource-price-snapshot.mjs`, `16,981 B`)
   - Source: `verify_resource_price_snapshot.c`
   - Coverage: 9 header + 9 component + 10 quality rank + 4 best-pair parity vectors + 16 fail-closed guards = `48/48` built-in checks + live `resource_price_snapshot.py` quality rank check
2. **`verify_manager_role_registry.elf`** (replaces `integration/office-managers/verify-manager-role-registry.mjs`, `16,579 B`)
   - Source: `verify_manager_role_registry.c`
   - Coverage: 14 canonical ID/alias + 11 audit bitmask + 9 policy compile parity vectors + 12 fail-closed guards = `46/46` built-in checks
3. **`verify_tender_price_guard.elf`** (replaces `integration/office-managers/verify-tender-price-guard.mjs`, `16,458 B`)
   - Source: `verify_tender_price_guard.c`
   - Coverage: 15 buy-offer 14-bit mask + 4 scope status + 5 floor/exposure parity vectors + 12 fail-closed guards = `36/36` built-in checks

All link `../../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s` (`-static --no-dynamic-linker -s -nostdlib -e _start`) with `INTERP=0 DYN_SEC=0 NEEDED=0`, `DET=true`, `env -i PATH=""`, strict JSON output, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, and `SHA256SUMS OK`.
