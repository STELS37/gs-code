// Pure-GS zero-libc policy gate absorbing scripts/check-std-semantic-index.sh (46 LOC).
// Scalar ABI (6 int64 inputs, 1 int64 result):
//   0  = PASS
//   10 = internal selftest invariant failure
//   11 = missing gs_std_dedup.elf or missing std-semantic-index.tsv in check mode
//   12 = stale index (cmp_eq != 1 or old_rows != new_rows in check mode)
//   13 = invalid/empty row count (new_rows <= 0)

fn std_idx_eval(
  dedup_ok:int,
  index_exists:int,
  write_mode:int,
  cmp_eq:int,
  old_rows:int,
  new_rows:int
) -> int
  = (dedup_ok != 1 || (write_mode != 1 && index_exists != 1)) ? 11 :
    ((new_rows <= 0) ? 13 :
    ((write_mode != 1 && (cmp_eq != 1 || old_rows != new_rows)) ? 12 : 0));

fn check_std_semantic_index_gate_eval(
  dedup_ok:int,
  index_exists:int,
  write_mode:int,
  cmp_eq:int,
  old_rows:int,
  new_rows:int
) -> int
  ensures result == 0 || result == 10 || result == 11 || result == 12 || result == 13
  = (std_idx_eval(1, 1, 0, 1, 803, 803) != 0 ||
     std_idx_eval(1, 0, 1, 0, 0, 803) != 0 ||
     std_idx_eval(0, 1, 0, 1, 803, 803) != 11 ||
     std_idx_eval(1, 0, 0, 1, 803, 803) != 11 ||
     std_idx_eval(1, 1, 0, 0, 803, 803) != 12 ||
     std_idx_eval(1, 1, 0, 1, 802, 803) != 12 ||
     std_idx_eval(1, 1, 0, 1, 0, 0) != 13) ? 10 :
    std_idx_eval(dedup_ok, index_exists, write_mode, cmp_eq, old_rows, new_rows);
