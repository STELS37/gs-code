# Office Math Membership & Dependency Gate (Direction 2)

Pure-GS zero-libc mandatory invariant verifier for the Office application (`office_membership_dep_gate.gs`), integrated into `scripts/gs office-math-gate` with automatic deterministic CAS compilation into `.gs-cache/cas/` (zero derived `.elf` committed). All 12 inputs fit strictly in non-negative 30-bit integers for the `--scalar-result` LE64 ABI.

## Enforced Invariants
- **Row-level membership & source identity (`21..24`):** total conservation, swap detection with preserved sum, unique `row_id`, non-zero source identity attestation hash, bounds/no-negative/no-overflow.
- **Currency, units & tax normalization (`31..33`):** document/policy currency match, cross-row currency flag, unit match, tax rate parity.
- **Dependency graph & action ordering (`34..36`):** prerequisite DAG mask, forbidden backward edge (`DomainRouter -> GovernanceIngress`), duplicate/replayed step guard.
- **Revision freshness & atomic write (`41..46`):** stale context (`rev7 vs rev8`), future/torn snapshot, WAL/row/audit partial write half-states, lock/phase-2 enforcement, composite cross-module digest parity.
