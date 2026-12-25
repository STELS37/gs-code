import std/idl_emitter
import std/csv

// Pillar 5 Zero-MD: IDL target mask allowlist + RFC 4180 CSV quote/EOL.
fn solve(full_mask:int, q:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_csv_is_quote(q) == 1 && std_csv_is_eol(10) == 1 in
  let neg = idl_target_mask_ok(0) == 0 && std_csv_err_overflow() == 3 in
  (pos && neg) ? (full_mask + q + 10) : -1;
