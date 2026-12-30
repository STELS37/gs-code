// Standalone zero-libc integrity gate for Agentic Arena v2 (>= 1000 tasks).
// Split into two 4-int pure checks (strict nargs <= 6).
// Returns 0 on PASS, or fail-closed code 101..107 on any invariant violation:
//   101: header_ok != 1 (tasks-v2.tsv schema header mismatch)
//   102: total_rows < 1000 (milestone task count regression)
//   103: uniq_ids != total_rows (duplicate task IDs)
//   104: bad_cols != 0 (malformed row != 5 columns)
//   105: std_lib_total <= 0 || std_covered < std_lib_total (uncovered std/ library module)
//   106: receipt_files < 16 (missing arena*_receipts.tsv batch file)
//   107: receipt_rows < 200 (missing receipt rows across arena*_receipts.tsv)
/// Verify 1000-row arena benchmark header, row count, ID uniqueness, and column count.
fn solve_rows(total_rows:int, uniq_ids:int, bad_cols:int, header_ok:int) -> int =
  header_ok != 1 ? 101 :
  total_rows < 1000 ? 102 :
  uniq_ids != total_rows ? 103 :
  bad_cols != 0 ? 104 :
  0;

/// Verify 1000-row arena benchmark std coverage and receipt file/row counts.
fn solve_cov(std_covered:int, std_lib_total:int, receipt_files:int, receipt_rows:int) -> int =
  std_lib_total <= 0 ? 105 :
  std_covered < std_lib_total ? 105 :
  receipt_files < 16 ? 106 :
  receipt_rows < 200 ? 107 :
  0;
