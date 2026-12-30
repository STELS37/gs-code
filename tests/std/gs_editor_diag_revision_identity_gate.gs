// Pure-GS zero-libc W^X roadmap gate for GS-EDITOR-DIAG-REVISION-IDENTITY.

/// Return 1 when authored document revision identity matches exactly on doc and rev.
fn edri_match_ok(doc_a:int, rev_a:int, doc_b:int, rev_b:int) -> int =
  (doc_a == doc_b && rev_a == rev_b && rev_a >= 0) ? 1 : 0;

/// Return 1 when a mismatched doc id or stale revision is rejected.
fn edri_reject_mismatch(doc_a:int, rev_a:int, doc_b:int, rev_b:int) -> int =
  (doc_a != doc_b || rev_a != rev_b) ? 1 : 0;

/// Accumulate exact identity match checks across document revisions.
fn edri_pos_step(acc:int, i:int, doc_id:int) -> int =
  acc + edri_match_ok(doc_id, i, doc_id, i);

/// Accumulate mismatch rejection checks across drifted revisions.
fn edri_neg_step(acc:int, i:int, doc_id:int) -> int =
  acc + edri_reject_mismatch(doc_id, i + 1, doc_id, i);

/// Verify exact revision identity matching and drift rejection.
fn edri_check(limit:int) -> int =
  let pos = iterate(edri_pos_step, limit, 0, 7) in
  let neg = iterate(edri_neg_step, limit, 0, 7) in
  let wrong_doc = edri_reject_mismatch(7, 3, 8, 3) in
  (pos == limit && neg == limit && wrong_doc == 1) ? 1 : 0;

/// Entry point executing gs-editor-diag-revision-identity-gate and returning 0 on pass.
effect(pure) fn main() -> int =
  edri_check(16) == 1 ? 0 : 1;
