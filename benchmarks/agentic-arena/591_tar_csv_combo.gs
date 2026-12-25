import std/tar
import std/csv

// Archive/Parser: USTAR tar safe typeflag allowlist + RFC 4180 CSV quote/EOL.
fn solve(tflag:int, q:int) -> int =
  let pos = std_tar_is_safe_typeflag(tflag) == 1 && std_tar_block_size() == 512 && std_csv_is_quote(q) == 1 && std_csv_is_eol(10) == 1 in
  let neg = std_tar_is_safe_typeflag(50) == 0 && std_csv_err_overflow() == 3 in
  (pos && neg) ? (tflag + 512 + q + 10) : -1;
