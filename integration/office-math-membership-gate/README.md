# Office Math Membership, Governance & Tender-Offer Gate (MP-2c)

Unified single-command verification (`sh scripts/gs office-math-gate`) bridging three pure-GS, zero-libc, deterministic ELF64 binaries built on demand into `.gs-cache/cas/`:

1. `office_membership_dep_gate.gs` (`--scalars 12 --scalar-result`): fixed 4-row batch (`mode=1..2`) and arbitrary-length O(1)-state streaming transactions (`mode=3..6`, verified live on 2,048-row batches), enforcing row membership/swap detection (`22`), source identity (`23`), bounds (`24`), count (`25`), sequence (`26`), currency/unit/tax (`31..33`), DAG deps & unknown-dep fail-closed (`34..37`), revision skew (`41..42`), atomicity/lock (`43..45`), and composite tag (`46`).
2. `apps/pure-gs/office-managers-os/main.gs` (`--scalars 8 --scalar-result`): governance verdict checks (`domain_id=0` -> `-1` FailClosed; `(1, 1)` -> `9001` EmergencyFloor).
3. `tender_offer_authority_contract.gs` (`--scalars 1 --scalar-result`): 15-code rejection parity + native 2,048-row `rev7 -> rev8` pipeline (`0` = PASS).

Verified under `env -i PATH=""` with `124/124 (100.0%)` negative mutations (incl. `rev7`/`rev8` concurrent skew, duplicate row IDs across 2,048 rows, mid-batch currency switch, and truncated/unaligned batch inputs).
