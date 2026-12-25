import std/csv_field_scan
import std/dns_hdr_flags

// Arena v2 expansion (878_csv_dns_flags_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ck = csvs_validate_record(b, 512, a, a, false) == 0 && csvs_validate_record(b, 512, 4, a, false) == -2 in
  let dk = dns_flags_validate(0, 12) == 0 && dns_flags_validate(16384, 12) == -2 in
  (ck && dk) ? (a + b) : -1;
