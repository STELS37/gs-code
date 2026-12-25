import std/base32
import std/csv

// Codec/Parser: RFC 4648 base32 encoding length + RFC 4180 CSV quote/EOL.
fn solve(n32:int, q:int) -> int =
  let pos = std_base32_pad_count_valid(3) == 1 && std_csv_is_quote(q) == 1 && std_csv_is_eol(10) == 1 in
  let neg = std_base32_pad_count_valid(2) == 0 && std_csv_err_overflow() == 3 in
  (pos && neg) ? (std_base32_enc_len(n32) + q + 10) : -1;
