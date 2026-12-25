# Office Managers Zero-Libc Policy Verifiers — Batch 18

Standalone deterministic zero-libc ELF64 x86-64 binaries replacing 3 `.mjs` verifier harnesses in `integration/office-managers/`, linking only `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s`.

| Binary | Replaces | Spec | Parity | Negative Guards | Total |
| --- | --- | --- | --- | --- | --- |
| `verify_outreach_copy_audit.elf` | `verify-outreach-copy-audit.mjs` (10,191 B) | `outreach-copy-audit.gs` | 14/14 | 15/15 | 29 |
| `verify_rail_pricing.elf` | `verify-rail-pricing.mjs` (11,622 B) | `rail-pricing.gs` | 10/10 | 10/10 | 20 |
| `verify_resource_index.elf` | `verify-resource-index.mjs` (10,625 B) | `resource-index.gs` | 18/18 | 10/10 | 28 |

## CLI Modes
- default: human-readable summary line (`PASS`/`FAIL`)
- `--json`: strict validated JSON summary with deterministic SHA-256 suite tag
- `--self-test-negative`: runs fail-closed invalid-input and formal invariant law guards
- `--eval <mode> <args...>`: direct integer evaluation (`env -i PATH=""`)

## Verification
Run `./verify_all.sh` to verify dual-build determinism (`DET=true`), `INTERP=0 DYN_SEC=0 NEEDED=0`, live Python cross-checks, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, and `SHA256SUMS` (8/8 OK).
