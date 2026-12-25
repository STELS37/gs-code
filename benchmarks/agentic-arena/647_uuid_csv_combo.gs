import std/uuid
import std/csv

// ID/Parser: RFC 4122/9562 UUID version/variant + RFC 4180 CSV quote/EOL.
fn solve(ver:int, q:int) -> int =
  let pos = std_uuid_version_valid(ver) == 1 && std_csv_is_quote(q) == 1 && std_csv_is_eol(10) == 1 in
  let neg = std_uuid_version_valid(9) == 0 && std_csv_err_overflow() == 3 in
  (pos && neg) ? (std_uuid_str_len() + ver + q + 10) : -1;
