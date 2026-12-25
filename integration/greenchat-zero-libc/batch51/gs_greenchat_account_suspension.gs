// Pure-GS zero-libc replacement of gs_greenchat_account_suspension.c (batch51)
fn suspension_reason_bounds(start: int, end: int, max_len: int, truncate_mode: int) -> int =
  (start < 0 || end < 0 || start >= end) ? 0 :
  ((start > 1048575 || end > 1048575) ? (0 - 1) :
  let tlen = end - start in
  (truncate_mode == 0) ?
    ((tlen > max_len) ? (0 - 1) : (start * 1048576 + end)) :
    (start * 1048576 + ((tlen > max_len) ? (start + max_len) : end)));

fn suspension_verdict_kind(has_suspended: int, suspended_at: int, has_until: int, until_val: int, server_now: int) -> int =
  (has_suspended == 0) ? 0 :
  let temporary = (has_until != 0 && until_val > suspended_at) ? 1 : 0 in
  (temporary == 1 && until_val <= server_now) ? 0 :
  ((temporary == 1) ? 1 : 2);

fn gs_greenchat_account_suspension_main() -> int =
  let ok =
    ((suspension_reason_bounds(0 - 1, 0, 10, 0) == 0) ? 1 : 0) +
    ((suspension_reason_bounds(2, 7, 10, 0) == (2 * 1048576 + 7)) ? 1 : 0) +
    ((suspension_reason_bounds(2, 7, 3, 0) == (0 - 1)) ? 1 : 0) +
    ((suspension_reason_bounds(2, 7, 3, 1) == (2 * 1048576 + 5)) ? 1 : 0) +
    ((suspension_verdict_kind(0, 100, 1, 200, 150) == 0) ? 1 : 0) +
    ((suspension_verdict_kind(1, 100, 1, 200, 150) == 1) ? 1 : 0) +
    ((suspension_verdict_kind(1, 100, 1, 200, 200) == 0) ? 1 : 0) +
    ((suspension_verdict_kind(1, 100, 1, 50, 150) == 2) ? 1 : 0) +
    ((suspension_verdict_kind(1, 100, 0, 0, 150) == 2) ? 1 : 0)
  in
  (ok == 9) ? 0 : 1;
