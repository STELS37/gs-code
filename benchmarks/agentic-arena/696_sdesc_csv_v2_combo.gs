import std/service_descriptor
import std/csv

// Pillar 5 Zero-MD: GSD4 service descriptor + RFC 4180 CSV quote/EOL.
fn solve(max_bytes:int, q:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_csv_is_quote(q) == 1 && std_csv_is_eol(10) == 1 in
  let neg = std_csv_err_overflow() == 3 in
  (pos && neg) ? (max_bytes + q + 10) : -1;
