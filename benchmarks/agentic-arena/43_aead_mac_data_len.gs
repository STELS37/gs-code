import std/chacha20_poly1305

fn solve(a:int, b:int) -> int =
  std_aead_mac_data_len(a, b);
