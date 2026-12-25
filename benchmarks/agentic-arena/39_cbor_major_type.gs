import std/cbor

fn solve(a:int, b:int) -> int =
  std_cbor_major(a) * 100 + std_cbor_ai(b);
