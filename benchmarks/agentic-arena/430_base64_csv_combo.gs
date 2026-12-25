import std/base64
import std/csv

// Codec/Parser: RFC 4648 base64 encoding length + RFC 4180 CSV quote/EOL.
fn solve(n64:int, q:int) -> int =
  let pos = std_base64_sextet_std(65) == 0 && std_csv_is_quote(q) == 1 && std_csv_is_eol(10) == 1 in
  let neg = std_base64_dec_max_len(0) == 0 && std_csv_err_overflow() == 3 in
  (pos && neg) ? (std_base64_enc_len(n64, 1) + q + 10) : -1;
