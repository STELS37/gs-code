import std/dns

fn solve(a:int, b:int) -> int =
  let w = std_dns_scratch_words(a) in
  w <= b ? w : std_dns_status_capacity();
