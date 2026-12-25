import std/tls13

fn solve(a:int, b:int) -> int =
  let payload = std_max(0, std_min(a, std_tls13_max_plaintext())) in
  let overhead = std_tls13_record_hdr_bytes() + std_max(0, b) in
  payload + overhead;
