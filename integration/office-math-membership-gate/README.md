# Office Math Membership & Dependency Gate (Direction 2)

Pure-GS zero-libc mandatory invariant verifier for the Office application (`office_membership_dep_gate.gs`), integrated into `scripts/gs office-math-gate` with automatic deterministic CAS compilation into `.gs-cache/cas/` (zero derived `.elf` committed). All 12 inputs fit strictly in non-negative 30-bit integers for the `--scalar-result` LE64 ABI.

## Enforced Invariants
- **Row-level membership & source identity (`21..24`):** total conservation, swap detection with preserved sum, unique `row_id`, non-zero source identity attestation hash, bounds/no-negative/no-overflow.
- **Currency, units & tax normalization (`31..33`):** document/policy currency match, cross-row currency flag, unit match, tax rate parity.
- **Dependency graph & action ordering (`34..36`):** prerequisite DAG mask, forbidden backward edge (`DomainRouter -> GovernanceIngress`), duplicate/replayed step guard.
- **Revision freshness & atomic write (`41..46`):** stale context (`rev7 vs rev8`), future/torn snapshot, WAL/row/audit partial write half-states, lock/phase-2 enforcement, composite cross-module digest parity.

## Tender Offer Authority Contract & Office 2048 Pipeline (`tender_offer_authority_contract.gs`)
Pure-GS zero-libc contract + native 2,048-row Office 2048 pipeline mirroring live `de3-netcup` `tender_offer_authority.py` (`54,238 B`, `sha256: 04f8808f54e6977a3e97683eb359a8ade822470afe71e0815b77056d3e7f1c1d`, lines 895–974; **local training contour only**, zero mutations to `/opt/office-internal-managers/current` at `902e6305`):
- All **15 explicit rejection codes**: `check_price` (`101..108`), `validate_send` (`201..207`).
- `tax_mode ∈ {1=VAT_EXCLUDED, 2=VAT_PLUS, 3="+ НДС"}`, V2 `rate_unit == RUB_TON (1)`, tolerance `0.01` (V2 = `1` cent) vs `0` (V1).
- Hard safety consequence flags strictly `0` (`can_send_from_price_check=False`, `firm_buy_verified=False`, `fleet_reserved=False`, `confirms_transport_order=False`).
- Native **2,048-row** `rev7 -> rev8` evaluation (`toa_eval_2048`, zero recursion via `8/64/512/2048` roll-up), same-sum row/source swap detection (`toa_pair_digest`), and idempotent atomic activation (`toa_activate_once`, replay = `0` writes, skips/downgrades rejected).
- Stage-1 `--scalar-result` self-test: **`32/32 PASS`** (`printf '\0\0\0\0\0\0\0\0' | env -i PATH="" .gs-cache/cas/toa_contract.elf`).
