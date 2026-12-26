# Office Math Membership, Governance, Migration & FX Gate (MP-2d)

Unified single-command verification (`sh scripts/gs office-math-gate`) bridging three pure-GS, zero-libc, deterministic ELF64 binaries built on demand into `.gs-cache/cas/`:

1. `office_membership_dep_gate.gs` (`--scalars 12 --scalar-result`):
   - fixed 4-row batch (`mode=1..2`) and O(1)-state streaming transactions (`mode=3..6`, verified live on 2,048 rows);
   - multi-batch `rev7 -> rev8` migration row-count/sum/digest conservation (`mode=7`, codes `51..54`);
   - cross-currency rounding boundary checks (`RUB`/`USD`/`EUR`, V2 `0.01` tol vs `0.02` reject, V1 `0.00` exact; `mode=8`, codes `55..57`).
2. `apps/pure-gs/office-managers-os/main.gs` (`--scalars 8 --scalar-result`): governance verdict checks (`domain_id=0` -> `-1` FailClosed; `(1, 1)` -> `9001` EmergencyFloor; `(2, 1)` -> `9002`; `(1872, 1)` -> `991072`).
3. `tender_offer_authority_contract.gs` (`--scalars 1 --scalar-result`): 15-code rejection parity + native 2,048-row `rev7 -> rev8` pipeline (`0` = PASS).

Verified under `env -i PATH=""` with `152/152 (100.0%)` negative mutations.
