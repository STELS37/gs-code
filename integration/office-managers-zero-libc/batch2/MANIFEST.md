# Office Managers Policy Verifiers — Zero-Libc ELF64 Batch 2

Standalone zero-libc x86-64 ELF64 replacements under `integration/office-managers-zero-libc/batch2/`.

## Migrated Harnesses

1. **`verify_tax_fx_basis.elf`** (replaces `integration/office-managers/verify-tax-fx-basis.mjs`, `17,904 B`)
   - Source: `verify_tax_fx_basis.c`
   - Links `../../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s` (`-static --no-dynamic-linker -s -nostdlib -e _start`)
   - Coverage: 10 `economic_amount_x100` + 6 `normalize_money_x100` parity vectors + 24 negative fail-closed guards = `40/40` built-in checks + live `tax_fx_basis.py` parity (`16/16`)
2. **`verify_contract_semantics.elf`** (replaces `integration/office-managers/verify-contract-semantics.mjs`, `17,117 B`)
   - Source: `verify_contract_semantics.c`
   - Links `../../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s` (`-static --no-dynamic-linker -s -nostdlib -e _start`)
   - Coverage: 15 level-order + 10 distribution + 10 quote-decision + 12 send-gate parity vectors + 12 negative fail-closed guards = `59/59` built-in checks + live `contract_semantics.py` parity (`47/47`)

## Verification

Run `./verify_all.sh` for dual-build determinism (`DET=true`), `readelf -l -d` (`INTERP=0 DYN_SEC=0 NEEDED=0`), `env -i PATH=""` execution (default, `--json`, `--self-test-negative`), live Python differential parity, hygiene (`JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`), and `SHA256SUMS` verification.
