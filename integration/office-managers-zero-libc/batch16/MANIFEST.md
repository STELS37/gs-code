# Office Managers Zero-Libc Policy Verifiers — Batch 16

Standalone deterministic zero-libc ELF64 x86-64 binaries replacing 3 `.mjs` verifier harnesses in `integration/office-managers/`, linking only `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s`.

| Binary | Replaces | Spec | Parity | Negative Guards | Total |
| --- | --- | --- | --- | --- | --- |
| `verify_customer_counteroffer_policy.elf` | `verify-customer-counteroffer-policy.mjs` (10,177 B) | `customer-counteroffer-policy.gs` | 64/64 | 11/11 | 75 |
| `verify_international_quote_currency.elf` | `verify-international-quote-currency.mjs` (10,530 B) | `international-quote-currency.gs` | 14/14 | 13/13 | 27 |
| `verify_manager_case_policy.elf` | `verify-manager-case-policy.mjs` (11,637 B) | `manager-case-policy.gs` | 79/79 | 15/15 | 94 |

## CLI Modes
- default: human-readable summary line (`PASS`/`FAIL`)
- `--json`: strict validated JSON summary with deterministic SHA-256 suite tag
- `--self-test-negative`: runs fail-closed invalid-input and formal invariant law guards
- `--eval <mode> <args...>`: direct integer evaluation (`env -i PATH=""`)

## Verification
Run `./verify_all.sh` to verify dual-build determinism (`DET=true`), `INTERP=0 DYN_SEC=0 NEEDED=0`, live Python cross-checks, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, and `SHA256SUMS` (8/8 OK).
