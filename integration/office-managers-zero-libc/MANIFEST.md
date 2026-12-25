# Office Managers Policy Verifiers — Zero-Libc ELF64

Standalone zero-libc x86-64 ELF64 replacements for the Node.js `.mjs` policy verifier harnesses under `integration/office-managers/` (separate from sibling-owned `integration/office-managers/zero-libc/`).

## Migrated Harness

- **`verify_tender_offer_authority.elf`** (replaces `integration/office-managers/verify-tender-offer-authority.mjs`, `18,751 B`)
  - Source: `verify_tender_offer_authority.c`
  - Links directly against `../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s` with `-static --no-dynamic-linker -s -nostdlib -e _start`
  - Invariants: `INTERP=0 DYN_SEC=0 NEEDED=0`, `DET=true`, `env -i PATH=""`, zero Python/Node/libc at runtime
  - Coverage:
    - 20 `tender_check_price_core` parity vectors (V1 exact, V2 grid ±0.01 tol, drift/purpose/invalidated/mode/state/manager/proof/opp/unit/currency/tax/rate)
    - 10 `tender_validate_send_core` parity vectors (9 inline + public packet changed guard)
    - 4 `tender_expiry_core` parity vectors
    - 12 negative fail-closed & authority-escalation guards (incl. non-binding override denial, lease invalid, short buffers, invalid YYYYMMDD dates)
  - Modes: default summary, `--json` (strictly validated via `gs_json_validate_strict`), `--self-test-negative`, and `--eval price|send|expiry <ints...>`

## Verification

Run `./verify_all.sh` to perform:
1. Two isolated clean builds + byte-exact `cmp` (`DET=true`)
2. `readelf -l -d` zero-libc check (`INTERP=0 DYN_SEC=0 NEEDED=0`)
3. `env -i PATH=""` execution of default, `--json`, and `--self-test-negative`
4. Direct differential parity (`34/34`) against live `/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared/tender_offer_authority.py`
5. Hygiene check (`JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`)
6. `sha256sum -c SHA256SUMS`
