# Office Math Membership & Dependency DAG Gate (MP-2b)

Pure-GS, zero-libc, deterministic ELF64 gate (`--scalars 12 --scalar-result`) enforcing:
- fixed 4-row batch verification (`mode=1`, tag `mode=2`);
- arbitrary-length O(1)-state streaming transactions (`mode=3` hash step, `mode=4` row check, `mode=5` finalize, `mode=6` composite tag), verified live on 2,048-row batches;
- row-level membership & source identity hash (catches single-row swaps preserving total sum);
- currency, unit, and tax-rate agreement (`31`, `32`, `33`);
- dependency DAG prerequisites (`34`), forbidden edges (`35`), duplicate steps (`36`), and fail-closed unknown dependencies (`37`);
- context revision (`41`, `42`), WAL/audit atomicity (`43`, `44`), lock/phase (`45`), and cross-module tag integrity (`46`).

Run via: `sh scripts/gs office-math-gate` (cold-cache auto-build into `.gs-cache/cas/office_membership_dep_gate.elf`).
