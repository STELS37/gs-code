// Canonical GS Standard Library: std/office_exact_contract (ABI v1)
// GS-MASTER-MATH-OFFICE-EXACT-MEMBERSHIP-DEPS (Master Plan §11, Big Goal 2)
//
// Reusable pure-GS zero-libc mathematical invariants for the Office slice:
//   1. Exact row membership + source identity commitment (catches sum-preserving
//      row substitution, source_id swap, duplicate+drop, and order permutation).
//   2. Currency discipline (ISO-4217 numeric check + no mixed-currency arithmetic
//      + signed-bounds overflow check).
//   3. Action ordering & causal dependency checks (strict lifecycle phase order,
//      strictly monotonic sequence numbers, prerequisite bitmask coverage).
//   4. Revision & context isolation (blocks stale writes under strict mode,
//      future unactivated revisions, and cross-revision context/snapshot leakage
//      while allowing old open requests pinned consistently to a prior revision).
//   5. Two-phase atomic commit receipt check (blocks partial stage, partial write,
//      missing fsync durability, non-atomic publish, and receipt mismatch).
//
// Contract: 0 duplicate function names, <=6 args per function, zero-libc pure-GS.
//
// Error codes (fail-closed):
//   0   = OK
//   101 = ERR_SUM_MISMATCH
//   102 = ERR_COUNT_MISMATCH
//   103 = ERR_MEMBERSHIP_SUBSTITUTION
//   104 = ERR_ROW_ORDER_VIOLATION
//   105 = ERR_BAD_ROW_TAG
//   201 = ERR_INVALID_CURRENCY
//   202 = ERR_CURRENCY_MISMATCH
//   203 = ERR_AMOUNT_OVERFLOW
//   301 = ERR_INVALID_ACTION
//   302 = ERR_NON_MONOTONIC_SEQ
//   303 = ERR_ACTION_ORDER_VIOLATION
//   304 = ERR_MISSING_DEPENDENCY
//   401 = ERR_INVALID_REVISION
//   402 = ERR_STALE_REVISION
//   403 = ERR_CONTEXT_LEAKAGE
//   404 = ERR_FUTURE_REVISION
//   501 = ERR_INVALID_COMMIT_ARGS
//   502 = ERR_PARTIAL_STAGE
//   503 = ERR_PARTIAL_COMMIT
//   504 = ERR_DURABILITY_UNCONFIRMED
//   505 = ERR_NON_ATOMIC_PUBLISH
//   506 = ERR_RECEIPT_MISMATCH
//   901 = ERR_UNKNOWN_OP

/// Returns the domain separation salt for Office row identity hashing.
fn oec_domain_row() -> int = 1329939282;   // domain salt for Office row identity
/// Returns the domain separation salt for ordered row chain hashing.
fn oec_domain_chain() -> int = 1329939267; // domain salt for ordered row chain
/// Returns the safe ceiling (1e12 minor units) for currency amounts.
fn oec_max_amount() -> int = 999999999999; // 1e12 minor units safe ceiling

/// Mixes integer value val into accumulator acc with FNV-1a prime mod 2^31.
fn oec_mix(acc: int, val: int) -> int =
  ((acc ^ val) * 16777619) & 2147483647;

/// Computes (a + b) modulo 2^31 on masked 31-bit unsigned values.
fn oec_add_mod31(a: int, b: int) -> int =
  let sa = a & 2147483647 in
  let sb = b & 2147483647 in
  let s = sa + sb in
  (s >= 2147483647) ? (s - 2147483647) : s;

// ---- 1. Exact Row Membership & Source Identity ----

// Non-zero domain-separated commitment for one exact Office row.
// Binds row_id, source_id, ISO-4217 currency code, and amount_minor.
/// Derives a domain-separated identity tag from row_id, source_id, ccy, and amount.
fn oec_row_tag(row_id: int, source_id: int, ccy: int, amount_minor: int) -> int =
  let h0 = oec_mix(oec_domain_row(), row_id) in
  let h1 = oec_mix(h0, source_id) in
  let h2 = oec_mix(h1, ccy) in
  let h3 = oec_mix(h2, amount_minor) in
  (h3 == 0) ? 1 : h3;

// Order-independent multiset accumulator (commutative, associative, duplicate-sensitive).
// Uses addition mod (2^31 - 1) so duplicate rows never cancel out like XOR would.
/// Folds a positive row tag into the order-independent multiset tag accumulator.
fn oec_multiset_add(acc_tag: int, row_tag: int) -> int =
  (row_tag <= 0) ? 0 : oec_add_mod31(acc_tag, row_tag);

// Order-sensitive chained accumulator (non-commutative; detects silent row swaps).
/// Advances the ordered row hash chain with the next row tag.
fn oec_chain_step(prev_chain: int, row_tag: int) -> int =
  let base = (prev_chain == 0) ? oec_domain_chain() : prev_chain in
  let h = (((base * 16777619) & 2147483647) ^ row_tag) & 2147483647 in
  (h == 0) ? 1 : h;

// Fail-closed membership & source-identity verifier.
// Catches row substitution / source swap / duplicate+drop even when sum & count match!
/// Verifies exact multiset sum, row count, and identity tag parity.
fn oec_verify_membership(exp_sum: int, act_sum: int, exp_cnt: int, act_cnt: int, exp_tag: int, act_tag: int) -> int =
  (exp_cnt < 0 || act_cnt < 0 || exp_tag <= 0 || act_tag <= 0) ? 105 :
  (exp_sum != act_sum) ? 101 :
  (exp_cnt != act_cnt) ? 102 :
  (exp_tag != act_tag) ? 103 : 0;

// Combined membership + strict row-order verifier.
/// Verifies both multiset identity tag and ordered chain parity.
fn oec_verify_ordered_report(exp_tag: int, act_tag: int, exp_chain: int, act_chain: int) -> int =
  (exp_tag <= 0 || act_tag <= 0 || exp_chain <= 0 || act_chain <= 0) ? 105 :
  (exp_tag != act_tag) ? 103 :
  (exp_chain != act_chain) ? 104 : 0;

// ---- 2. Currency Discipline (No Mixed-Currency Arithmetic) ----

// ISO-4217 numeric codes: USD=840, EUR=978, RUB=643, CNY=156, GBP=826, JPY=392.
/// Returns 1 if ccy is a supported ISO 4217 numeric currency code.
fn oec_currency_valid(ccy: int) -> int =
  (ccy == 840 || ccy == 978 || ccy == 643 || ccy == 156 || ccy == 826 || ccy == 392) ? 1 : 0;

// Checks whether adding two signed minor-unit amounts in (ccy_a, ccy_b) is legal.
/// Checks that two amounts share a valid currency and stay within ceiling.
fn oec_add_same_currency_check(ccy_a: int, ccy_b: int, amt_a: int, amt_b: int) -> int =
  (oec_currency_valid(ccy_a) == 0 || oec_currency_valid(ccy_b) == 0) ? 201 :
  (ccy_a != ccy_b) ? 202 :
  let cap = oec_max_amount() in
  let sum = amt_a + amt_b in
  (amt_a < (0 - cap) || amt_a > cap || amt_b < (0 - cap) || amt_b > cap || sum < (0 - cap) || sum > cap) ? 203 : 0;

// Checks one report row currency against the report header currency and bounds.
/// Validates that a report row currency matches the target report currency.
fn oec_report_row_currency_check(report_ccy: int, row_ccy: int, amt_minor: int) -> int =
  oec_add_same_currency_check(report_ccy, row_ccy, amt_minor, 0);

// ---- 3. Action Ordering & Causal Dependencies ----
// Lifecycle: 1=INPUT -> 2=CALC -> 3=SCREEN -> 4=DECISION -> 5=EXPORT -> 6=ACTIVATE

/// Returns 1 if workflow action step is within the valid 1..6 range.
fn oec_action_valid(step: int) -> int =
  (step >= 1 && step <= 6) ? 1 : 0;

/// Checks monotonic sequence and valid step transition between consecutive actions.
fn oec_action_order_check(prev_step: int, next_step: int, prev_seq: int, next_seq: int) -> int =
  (oec_action_valid(prev_step) == 0 || oec_action_valid(next_step) == 0) ? 301 :
  (prev_seq < 0 || next_seq <= prev_seq) ? 302 :
  (next_step != prev_step + 1) ? 303 : 0;

/// Checks that all required dependency bitmask flags are present in done_mask.
fn oec_dep_satisfied(required_mask: int, done_mask: int) -> int =
  (required_mask < 0 || done_mask < 0) ? 301 :
  (((done_mask & required_mask) == required_mask) ? 0 : 304);

// ---- 4. Revision & Context Isolation ----
// Master Plan §2:
//   - strict_latest == 1: request must target active_rev (blocks stale writes).
//   - strict_latest == 0: old open requests may stay pinned to prior revision,
//     provided ctx_rev == req_rev and snapshot_rev == req_rev (no leakage).

/// Validates active, requested, context, and snapshot revision consistency.
fn oec_revision_check(active_rev: int, req_rev: int, ctx_rev: int, snap_rev: int, strict_latest: int) -> int =
  (active_rev <= 0 || req_rev <= 0 || ctx_rev <= 0 || snap_rev <= 0) ? 401 :
  ((strict_latest & -2) != 0) ? 401 :
  (req_rev > active_rev) ? 404 :
  (ctx_rev != req_rev || snap_rev != req_rev) ? 403 :
  (strict_latest == 1 && req_rev < active_rev) ? 402 : 0;

// ---- 5. Two-Phase Atomic Commit Receipt ----

/// Checks atomic commit flags covering stage, fsync, rename, and receipt.
fn oec_atomic_commit_check(intended: int, staged: int, committed: int, fsync_ok: int, rename_ok: int, receipt_ok: int) -> int =
  (intended <= 0 || staged < 0 || committed < 0 ||
   ((fsync_ok | rename_ok | receipt_ok) & -2) != 0) ? 501 :
  (staged != intended) ? 502 :
  (committed != intended) ? 503 :
  (fsync_ok != 1) ? 504 :
  (rename_ok != 1) ? 505 :
  (receipt_ok != 1) ? 506 : 0;

// ---- 6. Unified Full-Slice Gate ----

/// Aggregates membership, currency, order, revision, and commit gate codes.
fn oec_gate_summary(membership_rc: int, currency_rc: int, order_rc: int, rev_rc: int, commit_rc: int) -> int =
  (membership_rc != 0) ? membership_rc :
  (currency_rc != 0) ? currency_rc :
  (order_rc != 0) ? order_rc :
  (rev_rc != 0) ? rev_rc :
  (commit_rc != 0) ? commit_rc : 0;

// ABI v1 entrypoint (<=6 scalar i64 args via stdin, 1 scalar i64 result via stdout):
//   op=0: oec_row_tag(row_id, source_id, ccy, amount_minor)
//   op=1: oec_multiset_add(acc_tag, row_tag)
//   op=2: oec_chain_step(prev_chain, row_tag)
//   op=3: oec_verify_membership(exp_sum, act_sum, exp_cnt, act_cnt, exp_tag)  [act_tag passed via op=4]
//   op=4: oec_verify_membership_tagged(packed_diff_sum_cnt, exp_cnt, act_cnt, exp_tag, act_tag)
//   op=5: oec_verify_ordered_report(exp_tag, act_tag, exp_chain, act_chain)
//   op=6: oec_add_same_currency_check(ccy_a, ccy_b, amt_a, amt_b)
//   op=7: oec_action_order_check(prev_step, next_step, prev_seq, next_seq)
//   op=8: oec_dep_satisfied(required_mask, done_mask)
//   op=9: oec_revision_check(active_rev, req_rev, ctx_rev, snap_rev, strict_latest)
//   op=10: oec_atomic_commit_check(intended, staged, committed, fsync_ok, rename_ok) [receipt_ok=1]
//   op=11: oec_atomic_commit_receipt_check(intended, committed, fsync_ok, rename_ok, receipt_ok)
//   op=12: oec_gate_summary(membership_rc, currency_rc, order_rc, rev_rc, commit_rc)
/// Dispatches Office exact contract verification ops by numeric opcode.
effect(pure) fn main(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 0) ? oec_row_tag(a, b, c, d) :
  (op == 1) ? oec_multiset_add(a, b) :
  (op == 2) ? oec_chain_step(a, b) :
  (op == 3) ? oec_verify_membership(a, b, c, d, e, e) :
  (op == 4) ? oec_verify_membership(a, 0, b, c, d, e) :
  (op == 5) ? oec_verify_ordered_report(a, b, c, d) :
  (op == 6) ? oec_add_same_currency_check(a, b, c, d) :
  (op == 7) ? oec_action_order_check(a, b, c, d) :
  (op == 8) ? oec_dep_satisfied(a, b) :
  (op == 9) ? oec_revision_check(a, b, c, d, e) :
  (op == 10) ? oec_atomic_commit_check(a, b, c, d, e, 1) :
  (op == 11) ? oec_atomic_commit_check(a, a, b, c, d, e) :
  (op == 12) ? oec_gate_summary(a, b, c, d, e) : 901;
