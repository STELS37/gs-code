# Office Math Membership, Governance, Migration & FX Gate (MP-2d)

Unified single-command verification (`sh scripts/gs office-math-gate`) bridging three pure-GS, zero-libc, deterministic ELF64 binaries built on demand into `.gs-cache/cas/`:

1. `office_membership_dep_gate.gs` (`--scalars 12 --scalar-result`):
   - fixed 4-row batch (`mode=1..2`) and O(1)-state streaming transactions (`mode=3..6`, verified live on 2,048 rows);
   - multi-batch `rev7 -> rev8` migration row-count/sum/digest conservation (`mode=7`, codes `51..54`);
   - cross-currency rounding boundary checks (`RUB`/`USD`/`EUR`, V2 `0.01` tol vs `0.02` reject, V1 `0.00` exact; `mode=8`, codes `55..57`).
2. `apps/pure-gs/office-managers-os/main.gs` (`--scalars 8 --scalar-result`): governance verdict checks (`domain_id=0` -> `-1` FailClosed; `(1, 1)` -> `9001` EmergencyFloor; `(2, 1)` -> `9002`; `(1872, 1)` -> `991072`).
3. `tender_offer_authority_contract.gs` (`--scalars 1 --scalar-result`): 15-code rejection parity + native 2,048-row `rev7 -> rev8` pipeline (`0` = PASS).

Verified under `env -i PATH=""` with `152/152 (100.0%)` negative mutations.

### MP-6h Read-Only Shadow Parity & Production Cutover Readiness Matrix
- **Shadow differential parity (zero PII, zero prod mutation)**: `34/34` expanded edge-case fixtures + `4/4` replay checks + `50/50` zero-libc ELF checks `PASS` (`0.00`/`0.01`/`0.02` rounding boundaries, multi-currency/VAT, case/whitespace/order recipient normalization, out-of-order `public_packet`, mixed priority `101..108 > 201..207 > 301..304`).

| Boundary | Local Pure-GS Status (`toa_contract.gs` + `office-managers-os/main.gs`) | Remaining Gap Before Live Prod Cutover (`902e6305`) |
| --- | --- | --- |
| Authority / Rejection Rules | `26,471 B`, `DET=1`, `zero_libc=1`, `50/50 PASS`, `15+4` codes (`101..108`, `201..207`, `301..304`) | Shadow-hook side-by-side behind Python `tender_offer_authority.py` (`04f8808f...1c1d`) |
| Governance OS Kernel | `apps/pure-gs/office-managers-os/main.gs` compiles cleanly (`145,223 B`, `DET=1`, `zero_libc=1`) | Live systemd unit wiring & traffic shadowing |
| PostgreSQL Tx Isolation | Synthetic 2,048-row state + atomic `gs-seed activate` CAS/`receipts.jsonl` | Real `SERIALIZABLE` / advisory-lock parity against `globalsystem-ai-cloud-postgres-1` |
| PDF-1.4 Renderer Parity | Minimal deterministic PDF-1.4 payload with SHA-256 export parity | Byte/layout parity vs production PDF renderer templates & fonts |
| SMTP / IMAP Adapter | `to`/`cc`/`case_key`/`source_message_key` contract verified | Live mail-provider `reply_plan` fetch & idempotent outbound send fence |
| Rollback SLA | Local `rollback` + `HOLD` + `verify-receipts PASS` (`<10 ms` switch) | Production canary soak + automated rollback timer & alert hook |
