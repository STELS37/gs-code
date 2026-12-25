# Office Managers Policy Verifiers — Zero-Libc ELF64 Batch 5

Standalone zero-libc x86-64 ELF64 replacements under `integration/office-managers-zero-libc/batch5/`.

## Migrated Harnesses

1. **`verify_downward_gate.elf`** (replaces `integration/office-managers/verify-downward-gate.mjs`, `15,284 B`)
   - Source: `verify_downward_gate.c`
   - Coverage: 9 authority + 5 drop-bp + 7 observation bitmask + 8 move-decision vectors + 11 fail-closed guards = `40/40` built-in checks (`--eval auth|drop|obs|move`) + live `authority.py`/`downward_gate.py` differential parity
2. **`verify_tender_item_reconciliation.elf`** (replaces `integration/office-managers/verify-tender-item-reconciliation.mjs`, `14,577 B`)
   - Source: `verify_tender_item_reconciliation.c`
   - Coverage: 15 reconciliation + 4 normalize parity vectors + 10 fail-closed guards = `29/29` built-in checks (`--eval status|qty|norm`) + live `tender_item_reconciliation.py` parity check
3. **`verify_tender_hourly_service.elf`** (replaces `integration/office-managers/verify-tender-hourly-service.mjs`, `13,971 B`)
   - Source: `verify_tender_hourly_service.c`
   - Coverage: 7 multi-fleet paid machine-hour cost/ask parity vectors + 10 fail-closed guards = `17/17` built-in checks (`--eval status|daily|work|wait`) + live `tender_hourly_service.py` module check

All link `../../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s` (`-static --no-dynamic-linker -s -nostdlib -e _start`) with `INTERP=0 DYN_SEC=0 NEEDED=0`, `DET=true`, `env -i PATH=""`, strict JSON output, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, and `SHA256SUMS OK`.
