import std/base64-url

fn solve(a:int, b:int) -> int =
  let cl = std_min(std_max(0, a), std_b64_max_in_bytes()) in
  std_b64_encoded_len(cl, b);
