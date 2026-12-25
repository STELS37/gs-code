import std/hex
import std/csv

// Codec/Parser: hex even-length encoding guard + RFC 4180 CSV quote/EOL.
fn solve(hbytes:int, q:int) -> int =
  let pos = std_hex_is_even(hbytes) == 1 && std_hex_dec_len(hbytes) == 8 && std_csv_is_quote(q) == 1 && std_csv_is_eol(10) == 1 in
  let neg = std_hex_dec_len(3) == -1 && std_csv_err_overflow() == 3 in
  (pos && neg) ? (std_hex_enc_len(hbytes) + q + 10) : -1;
