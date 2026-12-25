import std/zip_lfh_hdr

// PKZIP local file header positive + fail-closed compression-method guard.
fn solve(name_len:int, extra_len:int) -> int =
  let pos = zip_lfh_validate(zip_lfh_sig(), 20, 8, name_len, extra_len, 30 + name_len + extra_len) in
  let neg = zip_lfh_validate(zip_lfh_sig(), 20, 9, name_len, extra_len, 30 + name_len + extra_len) in
  (pos == 0 && neg == -3) ? (zip_lfh_base_len() + name_len + extra_len) : -1;
