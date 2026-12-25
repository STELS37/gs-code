import std/asn1_der

fn solve(a:int, b:int) -> int =
  std_asn1_der_is_constructed(a) * 10 + std_asn1_der_len_is_short(b);
