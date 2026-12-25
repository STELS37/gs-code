import std/semver
import std/csv

// Version/Parser: SemVer 2.0.0 comparison symmetry + RFC 4180 CSV quote/EOL.
fn solve(maj1:int, q:int) -> int =
  let pos = std_semver_cmp_core(maj1, 0, 0, 1, 9, 9) == 1 && std_csv_is_quote(q) == 1 && std_csv_is_eol(10) == 1 in
  let neg = std_semver_cmp_core(1, 0, 0, maj1, 0, 0) == -1 && std_csv_err_overflow() == 3 in
  (pos && neg) ? (maj1 * 10 + 1 + q + 10) : -1;
