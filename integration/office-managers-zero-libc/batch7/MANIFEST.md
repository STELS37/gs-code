# Office Managers Policy Verifiers — Zero-Libc ELF64 Batch 7

Standalone zero-libc x86-64 ELF64 replacements under `integration/office-managers-zero-libc/batch7/`.

## Migrated Harnesses

1. **`verify_tender_workload.elf`** (replaces `integration/office-managers/verify-tender-workload.mjs`, `12,860 B`)
   - Source: `verify_tender_workload.c`
   - Coverage: 4 leap-year date-add + 8 validation/duration/priority-tier vectors + 11 fail-closed guards = `23/23` built-in checks (`--eval after|validate|meets|tier`)
2. **`verify_tender_quote_unit.elf`** (replaces `integration/office-managers/verify-tender-quote-unit.mjs`, `12,737 B`)
   - Source: `verify_tender_quote_unit.c`
   - Coverage: 4 rate + 3 implied-tonnes + 3 revenue-delta + 2 hourly-quote vectors + 10 fail-closed guards = `22/22` built-in checks (`--eval rate|implied|clr_check|clr_delta|hourly`)
3. **`verify_decision_effort.elf`** (replaces `integration/office-managers/verify-decision-effort.mjs`, `12,722 B`)
   - Source: `verify_decision_effort.c`
   - Coverage: 11 effort-tier/next-step/reason-mask vectors + 7 fail-closed/authority-denial guards = `18/18` built-in checks (`--eval tier|step|mask`)

All link `../../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s` (`-static --no-dynamic-linker -s -nostdlib -e _start`) with `INTERP=0 DYN_SEC=0 NEEDED=0`, `DET=true`, `env -i PATH=""`, strict JSON output, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, and `SHA256SUMS OK`.
