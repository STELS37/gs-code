# Office Managers Policy Verifiers — Zero-Libc ELF64 Batch 4

Standalone zero-libc x86-64 ELF64 replacements under `integration/office-managers-zero-libc/batch4/`.

## Migrated Harnesses

1. **`verify_bank_economic_policy.elf`** (replaces `integration/office-managers/verify-bank-economic-policy.mjs`, `16,305 B`)
   - Source: `verify_bank_economic_policy.c`
   - Coverage: 10 fit + 4 locked + 4 app parity vectors + 10 fail-closed guards = `28/28` built-in checks (`--eval fit|delta|umask|app|locked`)
2. **`verify_execution_order_contract.elf`** (replaces `integration/office-managers/verify-execution-order-contract.mjs`, `15,896 B`)
   - Source: `verify_execution_order_contract.c`
   - Coverage: 8 sourcing + 5 scope + 10 admission parity vectors + 9 fail-closed guards = `32/32` built-in checks (`--eval sourcing|scope|admission`)
3. **`verify_quote_basis.elf`** (replaces `integration/office-managers/verify-quote-basis.mjs`, `15,879 B`)
   - Source: `verify_quote_basis.c`
   - Coverage: 4 math + 3 cost + 8 action + 4 drivers parity vectors + 8 fail-closed guards = `27/27` built-in checks (`--eval cycles|tonnes|cost_trip|cost_tonne|kind|topic|drivers`)

All link `../../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s` (`-static --no-dynamic-linker -s -nostdlib -e _start`) with `INTERP=0 DYN_SEC=0 NEEDED=0`, `DET=true`, `env -i PATH=""`, strict JSON output, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, and `SHA256SUMS OK`.
