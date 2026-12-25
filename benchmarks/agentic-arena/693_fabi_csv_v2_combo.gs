import std/frame-abi
import std/csv

// Pillar 5 ABI v2: Frame ABI v1 header + RFC 4180 CSV quote/EOL.
fn solve(hdr_words:int, q:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_csv_is_quote(q) == 1 && std_csv_is_eol(10) == 1 in
  let neg = fabi_err_bad_magic() == 1 && std_csv_err_overflow() == 3 in
  (pos && neg) ? (hdr_words * 10 + 1 + q + 10) : -1;
