// tests/std/gs_lsp_document_snapshot_identity_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-LSP-DOCUMENT-SNAPSHOT-IDENTITY.

/// Accept document snapshot transition only when version strictly increases.
fn lspdsi_version_ok(prev_ver: int, next_ver: int, doc_id_match: int) -> int =
  doc_id_match == 0 ? 0 :
  prev_ver >= 0 && next_ver > prev_ver ? 1 : 0;

/// Validate strict ordered range inside snapshot byte length.
fn lspdsi_range_ok(start_u: int, end_u: int, total_u: int) -> int =
  start_u < 0 ? 0 :
  end_u < start_u ? 0 :
  end_u > total_u ? 0 : 1;

/// Verify stale and mismatched document snapshots are rejected.
fn lspdsi_test_versioning() -> int =
  lspdsi_version_ok(1, 2, 1) != 1 ? 1 :
  lspdsi_version_ok(2, 2, 1) != 0 ? 2 :
  lspdsi_version_ok(3, 2, 1) != 0 ? 3 :
  lspdsi_version_ok(1, 2, 0) != 0 ? 4 :
  0;

/// Verify strict range bounds across empty, valid, and overflowing edits.
fn lspdsi_test_ranges() -> int =
  lspdsi_range_ok(0, 0, 10) != 1 ? 5 :
  lspdsi_range_ok(2, 10, 10) != 1 ? 6 :
  lspdsi_range_ok(-1, 2, 10) != 0 ? 7 :
  lspdsi_range_ok(5, 3, 10) != 0 ? 8 :
  lspdsi_range_ok(0, 11, 10) != 0 ? 9 :
  0;

/// Run all GS-LSP-DOCUMENT-SNAPSHOT-IDENTITY gate checks.
effect(pure) fn main() -> int =
  let r1 = lspdsi_test_versioning();
  r1 != 0 ? r1 :
  lspdsi_test_ranges();
