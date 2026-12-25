import std/pem

fn solve(a:int, b:int) -> int =
  std_pem_label_len_ok(a) * std_pem_max_label_len() + std_min(std_max(0, b), std_pem_max_body_bytes());
