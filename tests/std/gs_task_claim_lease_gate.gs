// tests/std/gs_task_claim_lease_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for canonical task-claim dispatch.
// Covers: sorted multi-key conflict rejection, bidirectional parent/child path-prefix
// conflict detection, and TTL lease expiry semantics.

/// Pack two 32-bit unsigned path segments into one 64-bit word.
fn tcl_pack2(hi: int, lo: int) -> int =
  ((hi & 4294967295) << 32) | (lo & 4294967295);

/// Extract the upper 32-bit segment from a packed 64-bit pair.
fn tcl_hi(w: int) -> int =
  (w >> 32) & 4294967295;

/// Extract the lower 32-bit segment from a packed 64-bit pair.
fn tcl_lo(w: int) -> int =
  w & 4294967295;

/// Compare two 2-part claim keys (scope, id) returning -1, 0, or 1.
fn tcl_key_cmp(s1: int, k1: int, s2: int, k2: int) -> int =
  s1 < s2 ? -1 :
  s1 > s2 ? 1 :
  k1 < k2 ? -1 :
  k1 > k2 ? 1 :
  0;

/// Return 1 when two claim keys are strictly ordered with no conflict.
fn tcl_pair_sorted_ok(s1: int, k1: int, s2: int, k2: int) -> int =
  tcl_key_cmp(s1, k1, s2, k2) < 0 ? 1 : 0;

/// Return 1 when two packed claim keys collide (duplicate multi-key).
fn tcl_multi_key_conflict(a: int, b: int) -> int =
  tcl_key_cmp(tcl_hi(a), tcl_lo(a), tcl_hi(b), tcl_lo(b)) == 0 ? 1 : 0;

/// Return 1 when a three-key sorted sequence has any adjacent conflict.
fn tcl_sorted3_conflict(a: int, b: int, c: int) -> int =
  tcl_pair_sorted_ok(tcl_hi(a), tcl_lo(a), tcl_hi(b), tcl_lo(b)) == 0 ? 1 :
  tcl_pair_sorted_ok(tcl_hi(b), tcl_lo(b), tcl_hi(c), tcl_lo(c)) == 0 ? 1 :
  0;

/// Return 1 when packed 2-segment path p is a prefix of (or equal to) path q.
/// A zero segment terminates the path (wildcard for all deeper children).
fn tcl_is_prefix2(p0: int, p1: int, q0: int, q1: int) -> int =
  p0 == 0 ? 1 :
  p0 != q0 ? 0 :
  p1 == 0 ? 1 :
  p1 == q1 ? 1 :
  0;

/// Return 1 when two packed 2-segment paths conflict in either direction.
/// Detects exact match, parent-blocks-child, and child-blocks-parent.
fn tcl_bidir_prefix_conflict(p: int, q: int) -> int =
  tcl_is_prefix2(tcl_hi(p), tcl_lo(p), tcl_hi(q), tcl_lo(q)) == 1 ? 1 :
  tcl_is_prefix2(tcl_hi(q), tcl_lo(q), tcl_hi(p), tcl_lo(p)) == 1 ? 1 :
  0;

/// Return 1 when a lease granted at granted_at with ttl is still active at now.
/// Rejects non-positive TTL, clock skew (now < granted_at), and boundary expiry.
fn tcl_lease_active(granted_at: int, ttl: int, now: int) -> int =
  ttl <= 0 ? 0 :
  now < granted_at ? 0 :
  (now - granted_at) < ttl ? 1 :
  0;

/// Return 1 when two leases are both active at now and share a path prefix.
fn tcl_claim_conflict(meta_a: int, meta_b: int, path_a: int, path_b: int, now: int) -> int =
  tcl_lease_active(tcl_hi(meta_a), tcl_lo(meta_a), now) == 0 ? 0 :
  tcl_lease_active(tcl_hi(meta_b), tcl_lo(meta_b), now) == 0 ? 0 :
  tcl_bidir_prefix_conflict(path_a, path_b);

/// Return 1 when inserting a canonical claim into a 2-claim sorted set succeeds.
fn tcl_admit_claim(k_cur: int, m_cur: int, p_cur: int, k_new: int, m_new: int, p_new: int) -> int =
  tcl_multi_key_conflict(k_cur, k_new) == 1 ? 0 :
  tcl_claim_conflict(m_cur, m_new, p_cur, p_new, tcl_hi(m_new)) == 1 ? 0 :
  1;

/// Execute all canonical task-claim lease gate assertions.
effect(pure) fn main() -> int =
  // 1. Sorted multi-key ordering and duplicate conflict rejection.
  tcl_key_cmp(1, 10, 1, 20) != -1 ? 1 :
  tcl_key_cmp(1, 20, 1, 10) != 1 ? 2 :
  tcl_key_cmp(1, 10, 2, 1) != -1 ? 3 :
  tcl_key_cmp(2, 5, 2, 5) != 0 ? 4 :
  tcl_multi_key_conflict(tcl_pack2(3, 7), tcl_pack2(3, 7)) != 1 ? 5 :
  tcl_multi_key_conflict(tcl_pack2(3, 7), tcl_pack2(3, 8)) != 0 ? 6 :
  tcl_sorted3_conflict(tcl_pack2(1, 1), tcl_pack2(1, 2), tcl_pack2(2, 1)) != 0 ? 7 :
  tcl_sorted3_conflict(tcl_pack2(1, 2), tcl_pack2(1, 2), tcl_pack2(2, 1)) != 1 ? 8 :
  tcl_sorted3_conflict(tcl_pack2(2, 1), tcl_pack2(1, 2), tcl_pack2(3, 1)) != 1 ? 9 :
  // 2. Bidirectional parent/child path-prefix conflict detection.
  tcl_bidir_prefix_conflict(tcl_pack2(10, 0), tcl_pack2(10, 20)) != 1 ? 10 :
  tcl_bidir_prefix_conflict(tcl_pack2(10, 20), tcl_pack2(10, 0)) != 1 ? 11 :
  tcl_bidir_prefix_conflict(tcl_pack2(10, 20), tcl_pack2(10, 20)) != 1 ? 12 :
  tcl_bidir_prefix_conflict(tcl_pack2(10, 20), tcl_pack2(10, 21)) != 0 ? 13 :
  tcl_bidir_prefix_conflict(tcl_pack2(10, 20), tcl_pack2(11, 20)) != 0 ? 14 :
  tcl_bidir_prefix_conflict(tcl_pack2(0, 0), tcl_pack2(99, 1)) != 1 ? 15 :
  // 3. TTL expiry, clock-skew fail-closed, and boundary semantics.
  tcl_lease_active(100, 30, 100) != 1 ? 16 :
  tcl_lease_active(100, 30, 129) != 1 ? 17 :
  tcl_lease_active(100, 30, 130) != 0 ? 18 :
  tcl_lease_active(100, 30, 99) != 0 ? 19 :
  tcl_lease_active(100, 0, 100) != 0 ? 20 :
  // 4. Combined claim-conflict and admission decisions.
  tcl_claim_conflict(tcl_pack2(100, 30), tcl_pack2(110, 30), tcl_pack2(10, 0), tcl_pack2(10, 20), 115) != 1 ? 21 :
  tcl_claim_conflict(tcl_pack2(100, 30), tcl_pack2(130, 30), tcl_pack2(10, 0), tcl_pack2(10, 20), 130) != 0 ? 22 :
  tcl_admit_claim(tcl_pack2(1, 1), tcl_pack2(100, 30), tcl_pack2(10, 0), tcl_pack2(1, 1), tcl_pack2(110, 30), tcl_pack2(20, 0)) != 0 ? 23 :
  tcl_admit_claim(tcl_pack2(1, 1), tcl_pack2(100, 30), tcl_pack2(10, 0), tcl_pack2(1, 2), tcl_pack2(110, 30), tcl_pack2(10, 20)) != 0 ? 24 :
  tcl_admit_claim(tcl_pack2(1, 1), tcl_pack2(100, 30), tcl_pack2(10, 0), tcl_pack2(1, 2), tcl_pack2(130, 30), tcl_pack2(10, 20)) != 1 ? 25 :
  tcl_admit_claim(tcl_pack2(1, 1), tcl_pack2(100, 30), tcl_pack2(10, 20), tcl_pack2(1, 2), tcl_pack2(110, 30), tcl_pack2(10, 21)) != 1 ? 26 :
  0;
